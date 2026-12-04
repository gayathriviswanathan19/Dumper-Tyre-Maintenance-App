const { db } = require('../config/firebase');
const { ROAD_CONDITIONS, recommendTyre } = require('../utils/tyreRecommendation');

const timestamp = () => new Date().toISOString();
const documentData = (snapshot) => snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);

async function getTyreForDumper(tyreId, dumperId) {
  const snapshot = await db.collection('tyres').doc(tyreId).get();
  if (!snapshot.exists) return { error: { status: 404, message: 'Tyre not found' } };
  const tyre = { id: snapshot.id, ...snapshot.data() };
  if (tyre.dumperId !== dumperId) {
    return { error: { status: 400, message: 'Tyre does not belong to the supplied dumper' } };
  }
  return { tyre };
}

function determineReadingStatus(tyre, reading) {
  const limits = tyre.manufacturerSpecifications || {};
  const pressureLimits = limits.pressureLimits || {};
  const temperatureLimits = limits.temperatureLimits || {};
  const statuses = [];
  const reasons = [];
  let allMeasuredValuesHaveLimits = true;

  if (isFiniteNumber(reading.pressure)) {
    const pressure = reading.pressure;
    const { min, max, criticalMin, criticalMax } = pressureLimits;
    if (!isFiniteNumber(min) || !isFiniteNumber(max)) allMeasuredValuesHaveLimits = false;
    if ((isFiniteNumber(criticalMin) && pressure < criticalMin) ||
        (isFiniteNumber(criticalMax) && pressure > criticalMax)) {
      statuses.push('Critical');
      reasons.push(`Pressure reading (${pressure} PSI) is outside configured critical manufacturer limits.`);
    } else if ((isFiniteNumber(min) && pressure < min) ||
        (isFiniteNumber(max) && pressure > max)) {
      statuses.push('Warning');
      reasons.push(`Pressure reading (${pressure} PSI) is outside the configured manufacturer operating range.`);
    }
  }

  if (isFiniteNumber(reading.temperature)) {
    const { max, criticalMax } = temperatureLimits;
    if (!isFiniteNumber(max)) allMeasuredValuesHaveLimits = false;
    if (isFiniteNumber(criticalMax) && reading.temperature > criticalMax) {
      statuses.push('Critical');
      reasons.push(`Temperature reading (${reading.temperature} °C) exceeds the configured critical manufacturer limit.`);
    } else if (isFiniteNumber(max) && reading.temperature > max) {
      statuses.push('Warning');
      reasons.push(`Temperature reading (${reading.temperature} °C) exceeds the configured manufacturer operating limit.`);
    }
  }

  return {
    status: statuses.includes('Critical')
      ? 'Critical'
      : statuses.includes('Warning')
        ? 'Warning'
        : allMeasuredValuesHaveLimits ? 'Good' : 'Unclassified',
    reasons,
  };
}

async function createReading(req, res) {
  try {
    const { tyreId } = req.params;
    const { dumperId, pressure, temperature, operatingHours, source = 'Manual' } = req.body;
    if (typeof dumperId !== 'string' || !dumperId.trim() ||
        (!isFiniteNumber(pressure) && !isFiniteNumber(temperature))) {
      return res.status(400).json({ success: false, message: 'Dumper ID and at least one numeric pressure or temperature reading are required' });
    }
    if ((isFiniteNumber(pressure) && pressure < 0) ||
        (isFiniteNumber(temperature) && temperature < -273.15) ||
        (isFiniteNumber(operatingHours) && operatingHours < 0)) {
      return res.status(400).json({ success: false, message: 'Pressure and operating hours must be non-negative; temperature must be above absolute zero' });
    }
    if (!['Manual', 'Simulated demonstration', 'IoT gateway'].includes(source)) {
      return res.status(400).json({ success: false, message: 'Source must be Manual, Simulated demonstration, or IoT gateway' });
    }

    const result = await getTyreForDumper(tyreId, dumperId);
    if (result.error) return res.status(result.error.status).json({ success: false, message: result.error.message });
    const { tyre } = result;
    const measuredAt = timestamp();
    const reading = {
      tyreId,
      dumperId,
      ...(isFiniteNumber(pressure) ? { pressure } : {}),
      ...(isFiniteNumber(temperature) ? { temperature } : {}),
      ...(isFiniteNumber(operatingHours) ? { operatingHours } : {}),
      source,
      measuredAt,
      status: 'Unclassified',
    };
    const evaluation = determineReadingStatus(tyre, reading);
    reading.status = evaluation.status;
    reading.reasons = evaluation.reasons;

    const batch = db.batch();
    const readingRef = db.collection('tyreReadings').doc();
    batch.set(readingRef, reading);
    const tyreUpdate = { latestReadingAt: measuredAt };
    if (isFiniteNumber(pressure)) tyreUpdate.pressure = pressure;
    if (isFiniteNumber(temperature)) tyreUpdate.temperature = temperature;
    if (isFiniteNumber(operatingHours)) tyreUpdate.totalUsageHours = operatingHours;
    const statusPriority = { Good: 0, Warning: 1, Critical: 2 };
    const currentPriority = statusPriority[tyre.status];
    const nextPriority = statusPriority[evaluation.status];
    const replaced = tyre.status === 'Replaced' || tyre.condition === 'Replaced';
    const unsafeOrDamaged = ['Warning', 'Critical'].includes(tyre.status) ||
      ['Damaged', 'Needs inspection'].includes(tyre.condition);
    if (!replaced && nextPriority !== undefined &&
        (currentPriority === undefined
          ? !(unsafeOrDamaged && evaluation.status === 'Good')
          : nextPriority > currentPriority)) {
      tyreUpdate.status = evaluation.status;
      if (!['Damaged', 'Needs inspection'].includes(tyre.condition)) {
        tyreUpdate.condition = evaluation.status;
      }
    }
    batch.update(db.collection('tyres').doc(tyreId), tyreUpdate);

    if (evaluation.status === 'Warning' || evaluation.status === 'Critical') {
      const alertRef = db.collection('alerts').doc();
      batch.set(alertRef, {
        tyreId,
        dumperId,
        category: evaluation.status,
        message: `${evaluation.status} tyre reading requires inspection`,
        details: evaluation.reasons.join(' '),
        reason: evaluation.reasons.join(' '),
        nextAction: evaluation.status === 'Critical'
          ? 'Follow the site safety procedure and arrange a qualified inspection before continued operation.'
          : 'Inspect the tyre and verify readings against manufacturer specifications.',
        status: 'Active',
        isRead: false,
        createdAt: measuredAt,
      });
    }

    await batch.commit();
    res.status(201).json({
      success: true,
      data: { id: readingRef.id, ...reading },
      classification: evaluation.status,
      message: evaluation.status === 'Unclassified'
        ? 'Reading recorded; no manufacturer limits are configured, so it was not classified.'
        : 'Reading recorded and evaluated against configured manufacturer limits.',
    });
  } catch (error) {
    console.error('Error recording tyre reading:', error);
    res.status(500).json({ success: false, message: 'Unable to record tyre reading' });
  }
}

async function getReadings(req, res) {
  try {
    const { tyreId } = req.params;
    const snapshot = await db.collection('tyreReadings').where('tyreId', '==', tyreId).get();
    const readings = documentData(snapshot).sort((a, b) => String(b.measuredAt).localeCompare(String(a.measuredAt)));
    res.json({ success: true, data: readings });
  } catch (error) {
    console.error('Error retrieving tyre readings:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve tyre readings' });
  }
}

async function createInspection(req, res) {
  try {
    const { tyreId } = req.params;
    const { dumperId, inspector, treadCondition, wear, damageType, description } = req.body;
    if (!dumperId || typeof inspector !== 'string' || !inspector.trim() ||
        !['Good', 'Monitor', 'Poor', 'Unsafe'].includes(treadCondition) ||
        typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ success: false, message: 'Dumper ID, inspector, tread condition, and inspection notes are required' });
    }
    if (damageType && !['Cut', 'Puncture', 'Crack', 'Bulge', 'Uneven wear', 'Other'].includes(damageType)) {
      return res.status(400).json({ success: false, message: 'Damage type is not supported' });
    }
    if (wear !== undefined && (!isFiniteNumber(wear) || wear < 0 || wear > 100)) {
      return res.status(400).json({ success: false, message: 'Wear must be a number from 0 to 100' });
    }
    const result = await getTyreForDumper(tyreId, dumperId);
    if (result.error) return res.status(result.error.status).json({ success: false, message: result.error.message });
    const { tyre } = result;

    const reportedAt = timestamp();
    const inspection = {
      tyreId, dumperId, inspector: inspector.trim(), treadCondition,
      ...(isFiniteNumber(wear) ? { wear } : {}),
      ...(damageType ? { damageType } : {}),
      description: description.trim(),
      reportedAt,
    };
    const treadLimits = tyre.manufacturerSpecifications?.treadLimits || {};
    const excessiveWear = isFiniteNumber(wear) &&
      isFiniteNumber(treadLimits.maxWearPercent) && wear > treadLimits.maxWearPercent;
    const criticalWear = isFiniteNumber(wear) &&
      isFiniteNumber(treadLimits.criticalWearPercent) && wear > treadLimits.criticalWearPercent;
    const needsAttention = Boolean(damageType) ||
      ['Poor', 'Unsafe'].includes(treadCondition) ||
      excessiveWear;
    const batch = db.batch();
    const inspectionRef = db.collection('inspections').doc();
    batch.set(inspectionRef, inspection);
    if (needsAttention) {
      const critical = treadCondition === 'Unsafe' || criticalWear;
      const inspectionStatus = critical ? 'Critical' : 'Warning';
      const statusPriority = { Good: 0, Warning: 1, Critical: 2 };
      const existingPriority = statusPriority[tyre.status];
      const inspectionPriority = statusPriority[inspectionStatus];
      batch.update(db.collection('tyres').doc(tyreId), {
        condition: 'Needs inspection',
        status: existingPriority !== undefined && existingPriority > inspectionPriority ? tyre.status : inspectionStatus,
      });
      const alertRef = db.collection('alerts').doc();
      const replacementAssessment = treadCondition === 'Poor' || treadCondition === 'Unsafe' || excessiveWear;
      batch.set(alertRef, {
        tyreId, dumperId,
        category: critical ? 'Critical' : 'Warning',
        message: replacementAssessment
          ? 'Tread condition requires maintenance / replacement assessment'
          : damageType ? `Reported ${damageType.toLowerCase()} / physical damage` : 'Inspection identified a tyre condition requiring attention',
        details: inspection.description,
        reason: excessiveWear
          ? 'Observed wear exceeds the configured tyre manufacturer wear limit.'
          : 'Recorded during a visual/manual inspection; this finding is not inferred from pressure or temperature.',
        nextAction: critical
          ? 'Follow the site safety procedure and obtain a qualified tyre inspection.'
          : replacementAssessment
            ? 'Arrange a qualified inspection and assess replacement against manufacturer wear criteria.'
            : 'Arrange a qualified inspection and maintenance review.',
        status: 'Active',
        isRead: false,
        createdAt: reportedAt,
      });
    }
    await batch.commit();
    res.status(201).json({ success: true, data: { id: inspectionRef.id, ...inspection } });
  } catch (error) {
    console.error('Error recording tyre inspection:', error);
    res.status(500).json({ success: false, message: 'Unable to record tyre inspection' });
  }
}

async function getInspections(req, res) {
  try {
    const snapshot = await db.collection('inspections').where('tyreId', '==', req.params.tyreId).get();
    const inspections = documentData(snapshot).sort((a, b) => String(b.reportedAt).localeCompare(String(a.reportedAt)));
    res.json({ success: true, data: inspections });
  } catch (error) {
    console.error('Error retrieving tyre inspections:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve tyre inspections' });
  }
}

async function saveRoadCondition(req, res) {
  try {
    const input = req.body;
    if (typeof input.dumperId !== 'string' || !input.dumperId.trim() || !ROAD_CONDITIONS[input.roadCondition]) {
      return res.status(400).json({ success: false, message: 'Dumper ID and a supported road condition are required' });
    }
    for (const field of ['dumperType', 'operatingEnvironment', 'intendedUsage']) {
      if (input[field] !== undefined && typeof input[field] !== 'string') {
        return res.status(400).json({ success: false, message: `${field} must be text` });
      }
    }
    if (input.loadCategory && !['Light', 'Typical', 'High', 'Overload'].includes(input.loadCategory)) {
      return res.status(400).json({ success: false, message: 'Load category is not supported' });
    }
    const dumperSnapshot = await db.collection('dumpers').doc(input.dumperId).get();
    if (!dumperSnapshot.exists) return res.status(404).json({ success: false, message: 'Dumper not found' });
    if (input.tyreId) {
      const result = await getTyreForDumper(input.tyreId, input.dumperId);
      if (result.error) return res.status(result.error.status).json({ success: false, message: result.error.message });
    }
    const recommendation = recommendTyre(input);
    const recordedAt = timestamp();
    const event = {
      dumperId: input.dumperId,
      ...(input.tyreId ? { tyreId: input.tyreId } : {}),
      roadCondition: input.roadCondition,
      ...(input.dumperType ? { dumperType: input.dumperType.trim() } : {}),
      ...(input.loadCategory ? { loadCategory: input.loadCategory } : {}),
      ...(input.operatingEnvironment ? { operatingEnvironment: input.operatingEnvironment.trim() } : {}),
      ...(input.intendedUsage ? { intendedUsage: input.intendedUsage.trim() } : {}),
      recordedAt,
      recommendation,
    };
    const batch = db.batch();
    const roadRef = db.collection('roadConditions').doc();
    const recommendationRef = db.collection('recommendations').doc();
    batch.set(roadRef, event);
    batch.set(recommendationRef, { ...event, roadConditionId: roadRef.id });
    await batch.commit();
    res.status(201).json({
      success: true,
      data: { id: roadRef.id, ...event, recommendationId: recommendationRef.id },
    });
  } catch (error) {
    console.error('Error recording road condition and recommendation:', error);
    res.status(500).json({ success: false, message: 'Unable to record road condition and recommendation' });
  }
}

async function getRoadConditions(req, res) {
  try {
    const snapshot = await db.collection('roadConditions').get();
    const events = documentData(snapshot)
      .filter((event) => !req.query.dumperId || event.dumperId === req.query.dumperId)
      .sort((a, b) => String(b.recordedAt).localeCompare(String(a.recordedAt)));
    res.json({ success: true, data: events });
  } catch (error) {
    console.error('Error retrieving road-condition history:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve road-condition history' });
  }
}

async function createRecommendation(req, res) {
  req.body = { ...req.body };
  return saveRoadCondition(req, res);
}

async function getDashboard(req, res) {
  try {
    const [dumpersSnap, tyresSnap, alertsSnap, readingsSnap, maintenanceSnap, damageSnap, roadsSnap, roadReportsSnap] = await Promise.all([
      db.collection('dumpers').get(),
      db.collection('tyres').get(),
      db.collection('alerts').get(),
      db.collection('tyreReadings').get(),
      db.collection('maintenanceRecords').get(),
      db.collection('damageReports').get(),
      db.collection('roadConditions').get(),
      db.collection('roadReports').get(),
    ]);
    const allDumpers = documentData(dumpersSnap);
    const tyres = documentData(tyresSnap);
    const alerts = documentData(alertsSnap);
    const readings = documentData(readingsSnap);
    const maintenance = documentData(maintenanceSnap);
    const damageReports = documentData(damageSnap);
    const roadConditions = documentData(roadsSnap);
    const roadReports = documentData(roadReportsSnap);
    const dumperId = req.query.dumperId;
    const scopedTyres = dumperId ? tyres.filter((tyre) => tyre.dumperId === dumperId) : tyres;
    const scopedTyreIds = new Set(scopedTyres.map((tyre) => tyre.id));
    const dumpers = dumperId
      ? allDumpers.filter((dumper) => dumper.id === dumperId)
      : allDumpers;
    const scopedAlerts = alerts.filter((alert) => (
      (!dumperId || alert.dumperId === dumperId || scopedTyreIds.has(alert.tyreId))
    ));
    const scopedReadings = readings.filter((reading) => scopedTyreIds.has(reading.tyreId));
    const scopedMaintenance = maintenance.filter((record) => scopedTyreIds.has(record.tyreId));
    const scopedDamageReports = damageReports.filter((record) => (
      !dumperId || record.dumperId === dumperId || scopedTyreIds.has(record.tyreId)
    ));
    const scopedRoadConditions = roadConditions.filter((event) => !dumperId || event.dumperId === dumperId);
    scopedReadings.sort((a, b) => String(a.measuredAt).localeCompare(String(b.measuredAt)));
    scopedRoadConditions.sort((a, b) => String(b.recordedAt).localeCompare(String(a.recordedAt)));

    const latestReadings = {};
    const trends = {};
    scopedReadings.forEach((reading) => {
      latestReadings[reading.tyreId] = reading;
      if (!trends[reading.tyreId]) trends[reading.tyreId] = [];
      trends[reading.tyreId].push({
        measuredAt: reading.measuredAt,
        ...(isFiniteNumber(reading.pressure) ? { pressure: reading.pressure } : {}),
        ...(isFiniteNumber(reading.temperature) ? { temperature: reading.temperature } : {}),
      });
    });
    Object.keys(trends).forEach((tyreId) => { trends[tyreId] = trends[tyreId].slice(-7); });

    const now = new Date();
    const dueAlerts = scopedTyres
      .filter((tyre) => tyre.status !== 'Replaced' && tyre.nextServiceDate && new Date(tyre.nextServiceDate) < now)
      .map((tyre) => ({
        id: `maintenance-due-${tyre.id}`,
        tyreId: tyre.id,
        dumperId: tyre.dumperId,
        category: 'Warning',
        message: 'Maintenance overdue',
        details: `Next service date was ${tyre.nextServiceDate}.`,
        reason: 'The recorded next-service date has passed.',
        nextAction: 'Arrange a maintenance inspection and record the completed service.',
        status: 'Active',
        createdAt: tyre.nextServiceDate,
      }));
    const activeAlerts = scopedAlerts.filter((alert) => alert.status !== 'Resolved');
    const combinedAlerts = [...activeAlerts, ...dueAlerts]
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const problemCounts = {};
    [...activeAlerts, ...scopedDamageReports].forEach((item) => {
      const type = item.damageType || item.category || 'Other';
      problemCounts[type] = (problemCounts[type] || 0) + 1;
    });

    // Scoped road condition reports
    const scopedRoadReports = roadReports.filter((r) => !dumperId || r.dumperId === dumperId);
    scopedRoadReports.sort((a, b) => String(b.reportedAt || b.createdAt).localeCompare(String(a.reportedAt || a.createdAt)));

    // Calculate Road Reports Admin Summary
    const hazardousConditions = ['Rough', 'Potholes', 'Rocky', 'Muddy', 'Uneven'];
    const roughLocations = new Set();
    const locationStats = {};

    roadReports.forEach((r) => {
      const loc = (r.roadLocation || 'Unknown').trim();
      if (!locationStats[loc]) {
        locationStats[loc] = { location: loc, totalReports: 0, damagedTyres: 0, criticalCount: 0, conditions: {} };
      }
      locationStats[loc].totalReports += 1;
      if (r.tyreDamageObserved && r.tyreDamageObserved !== 'None') locationStats[loc].damagedTyres += 1;
      if (r.priority === 'Critical') locationStats[loc].criticalCount += 1;
      const cond = r.roadCondition || 'Unknown';
      locationStats[loc].conditions[cond] = (locationStats[loc].conditions[cond] || 0) + 1;
      if (hazardousConditions.includes(cond)) roughLocations.add(loc);
    });

    const locationRanking = Object.values(locationStats)
      .map((item) => ({
        location: item.location,
        totalReports: item.totalReports,
        damagedTyres: item.damagedTyres,
        criticalCount: item.criticalCount,
        conditions: Object.keys(item.conditions),
        recommendedRoadInspection: item.totalReports >= 2,
        recommendedAction: item.damagedTyres >= 2
          ? 'Urgent route inspection & regrading'
          : item.totalReports >= 2
          ? 'Schedule road inspection'
          : 'Monitor road condition',
      }))
      .sort((a, b) => b.damagedTyres - a.damagedTyres || b.totalReports - a.totalReports);

    const roadReportSummary = {
      totalRoadReports: roadReports.length,
      roughRoadLocations: roughLocations.size,
      tyresReportedDamaged: roadReports.filter((r) => r.tyreDamageObserved && r.tyreDamageObserved !== 'None').length,
      pendingInspections: roadReports.filter((r) => r.maintenanceStatus === 'Pending' || r.maintenanceStatus === 'In Progress').length,
      criticalAlerts: Math.max(
        roadReports.filter((r) => r.priority === 'Critical').length,
        activeAlerts.filter((a) => a.category === 'Critical').length
      ),
      locationsWithHighestDamage: locationRanking,
    };

    res.json({
      success: true,
      data: {
        totalDumpers: dumpers.length,
        totalTyres: scopedTyres.length,
        tyreCounts: {
          normal: scopedTyres.filter((tyre) => tyre.status === 'Good').length,
          warning: scopedTyres.filter((tyre) => tyre.status === 'Warning').length,
          critical: scopedTyres.filter((tyre) => tyre.status === 'Critical').length,
          unclassified: scopedTyres.filter((tyre) => !['Good', 'Warning', 'Critical'].includes(tyre.status)).length,
        },
        tyres: scopedTyres,
        latestReadings,
        trends,
        activeAlerts: combinedAlerts,
        problemCounts,
        recentRoadConditions: scopedRoadConditions.slice(0, 10),
        roadReports: scopedRoadReports.slice(0, 15),
        roadReportSummary,
        maintenance: scopedMaintenance
          .sort((a, b) => String(b.date).localeCompare(String(a.date)))
          .slice(0, 10),
      },
    });
  } catch (error) {
    console.error('Error retrieving dashboard data:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve dashboard data' });
  }
}

module.exports = {
  createReading,
  getReadings,
  createInspection,
  getInspections,
  saveRoadCondition,
  getRoadConditions,
  createRecommendation,
  getDashboard,
  determineReadingStatus,
};
