// backend/controllers/roadReportController.js
// Handles Road Condition Monitoring, Road Damage Reports, Maintenance Alerts & Admin Analytics

const { db } = require('../config/firebase');

const timestamp = () => new Date().toISOString();
const documentData = (snapshot) => snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));

// Supported road conditions per requirements
const ROAD_CONDITIONS = ['Good', 'Rough', 'Potholes', 'Rocky', 'Muddy', 'Uneven'];

// Generates unconfirmed possible cause based on reported road condition and observed damage
function generatePossibleCause(roadCondition, damageObserved) {
  const causes = {
    Potholes: 'Possible impact pinch / rim flange cut / carcass break caused by pothole strike (Reported; unconfirmed by maintenance)',
    Rocky: 'Possible sharp stone penetration / tread cutting / rock drilling (Reported; unconfirmed by maintenance)',
    Muddy: 'Possible excessive wheel slip / hidden obstacle impact / sidewall abrasion (Reported; unconfirmed by maintenance)',
    Rough: 'Possible continuous dynamic shock / ply separation / shoulder wear (Reported; unconfirmed by maintenance)',
    Uneven: 'Possible uneven axle load transfer / lateral shear / irregular shoulder wear (Reported; unconfirmed by maintenance)',
    Good: 'Reported under normal surface; potential foreign object debris or mechanical alignment issue (Reported; unconfirmed by maintenance)',
  };

  const base = causes[roadCondition] || 'Reported road condition anomaly (Unconfirmed by maintenance)';
  if (damageObserved && damageObserved !== 'None') {
    return `${base}. Observed symptom: ${damageObserved}.`;
  }
  return base;
}

// Determines initial report priority based on condition and tyre damage severity
function calculatePriority(roadCondition, tyreDamageObserved, tyreCondition) {
  const severeDamages = ['Bulge', 'Tread Separation', 'Severe Cut', 'Puncture'];
  if (
    tyreCondition === 'Critical' ||
    severeDamages.includes(tyreDamageObserved) ||
    (roadCondition === 'Potholes' && tyreDamageObserved && tyreDamageObserved !== 'None')
  ) {
    return 'Critical';
  }
  if (
    ['Rough', 'Rocky', 'Uneven'].includes(roadCondition) ||
    tyreCondition === 'Warning' ||
    (tyreDamageObserved && tyreDamageObserved !== 'None')
  ) {
    return 'High';
  }
  if (roadCondition === 'Muddy') {
    return 'Medium';
  }
  return 'Low';
}

// 1. POST /api/road-reports - Operator submits road condition & tyre damage report
exports.createRoadReport = async (req, res) => {
  try {
    const {
      dumperId,
      roadLocation,
      roadCondition,
      tyrePosition,
      tyreDamageObserved = 'None',
      tyrePressure,
      tyreCondition = 'Good',
      photoUrl,
      reportedAt = timestamp(),
      operatorName = 'Operator',
      operatorEmail,
      additionalNotes = '',
    } = req.body;

    // Validation
    if (!dumperId || typeof dumperId !== 'string' || !dumperId.trim()) {
      return res.status(400).json({ success: false, message: 'Dumper ID is required' });
    }
    if (!roadLocation || typeof roadLocation !== 'string' || !roadLocation.trim()) {
      return res.status(400).json({ success: false, message: 'Road location or route name is required' });
    }
    if (!roadCondition || !ROAD_CONDITIONS.includes(roadCondition)) {
      return res.status(400).json({
        success: false,
        message: `Road condition must be one of: ${ROAD_CONDITIONS.join(', ')}`,
      });
    }

    const trimmedLocation = roadLocation.trim();
    const normalizedLocation = trimmedLocation.toLowerCase();

    // Check existing reports for this route to track repeated tyre damage
    const existingReportsSnap = await db.collection('roadReports').get();
    const existingReports = documentData(existingReportsSnap);
    const routeReports = existingReports.filter(
      (r) => (r.roadLocation || '').trim().toLowerCase() === normalizedLocation
    );
    const previousRouteIncidents = routeReports.length;
    const currentRouteIncidents = previousRouteIncidents + 1;

    // Recommend road inspection when multiple reports come from the same location
    const recommendRoadInspection = currentRouteIncidents >= 2;
    const recommendationMessage = recommendRoadInspection
      ? `Repeated tyre damage detected on "${trimmedLocation}" (${currentRouteIncidents} reports). Road inspection and surface grading strongly recommended.`
      : null;

    // Calculate priority and initial possible cause
    const priority = calculatePriority(roadCondition, tyreDamageObserved, tyreCondition);
    const possibleCause = generatePossibleCause(roadCondition, tyreDamageObserved);

    // Prepare report document
    const reportData = {
      dumperId: dumperId.trim(),
      roadLocation: trimmedLocation,
      roadCondition,
      tyrePosition: tyrePosition || 'Unspecified',
      tyreDamageObserved: tyreDamageObserved || 'None',
      tyrePressure: tyrePressure !== undefined && tyrePressure !== null ? Number(tyrePressure) : null,
      tyreCondition: tyreCondition || 'Good',
      photoUrl: photoUrl || null,
      reportedAt,
      operatorName: operatorName.trim(),
      operatorEmail: operatorEmail ? operatorEmail.trim() : null,
      additionalNotes: additionalNotes.trim(),
      priority,
      maintenanceStatus: 'Pending', // Pending, In Progress, Completed
      possibleCause,
      isConfirmedByMaintenance: false,
      confirmedDamageCause: null,
      serviceNotes: null,
      assignedTechnician: null,
      assignedTask: null,
      routeIncidentCount: currentRouteIncidents,
      recommendRoadInspection,
      roadInspectionRecommendation: recommendationMessage,
      createdAt: timestamp(),
      updatedAt: timestamp(),
    };

    const batch = db.batch();
    const reportRef = db.collection('roadReports').doc();
    batch.set(reportRef, reportData);

    // Create Maintenance Alert in 'alerts' collection
    const alertRef = db.collection('alerts').doc();
    const isCritical = priority === 'Critical';
    const alertCategory = isCritical ? 'Critical' : priority === 'High' ? 'Warning' : 'Info';
    
    batch.set(alertRef, {
      dumperId: dumperId.trim(),
      tyrePosition: tyrePosition || 'General',
      category: alertCategory,
      priority,
      message: `${isCritical ? 'CRITICAL ' : ''}Road Alert: ${dumperId} on ${trimmedLocation} (${roadCondition})`,
      details: `Condition: ${roadCondition} | Tyre: ${tyrePosition || 'N/A'} | Damage: ${tyreDamageObserved || 'None'}. ${possibleCause}`,
      reason: possibleCause,
      nextAction: isCritical
        ? 'Immediate tyre inspection required. Hold vehicle from rough routes until inspected.'
        : 'Review road report, check tyre wear, and assign maintenance task.',
      roadReportId: reportRef.id,
      status: 'Active',
      isRead: false,
      createdAt: reportedAt,
      recommendRoadInspection,
    });

    // Also update any matching tyre status if severe damage reported
    if (tyrePosition && (priority === 'Critical' || priority === 'High')) {
      const tyresSnap = await db.collection('tyres')
        .where('dumperId', '==', dumperId.trim())
        .get();
      
      const tyres = documentData(tyresSnap);
      const matchingTyre = tyres.find(
        (t) => (t.position || '').toLowerCase() === (tyrePosition || '').toLowerCase()
      );
      if (matchingTyre) {
        batch.update(db.collection('tyres').doc(matchingTyre.id), {
          condition: isCritical ? 'Damaged' : 'Needs inspection',
          status: isCritical ? 'Critical' : 'Warning',
          lastRoadReportAt: reportedAt,
        });
      }
    }

    await batch.commit();

    res.status(201).json({
      success: true,
      message: 'Road condition report submitted successfully. Maintenance team notified.',
      data: {
        id: reportRef.id,
        ...reportData,
        alertId: alertRef.id,
      },
    });
  } catch (error) {
    console.error('Error creating road condition report:', error);
    res.status(500).json({ success: false, message: 'Unable to submit road condition report', error: error.message });
  }
};

// 2. GET /api/road-reports - Maintenance team view all road alerts
exports.getAllRoadReports = async (req, res) => {
  try {
    const { dumperId, status, priority, roadLocation } = req.query;
    const snapshot = await db.collection('roadReports').get();
    let reports = documentData(snapshot);

    // Apply filters
    if (dumperId) {
      reports = reports.filter((r) => r.dumperId === dumperId);
    }
    if (status) {
      reports = reports.filter((r) => r.maintenanceStatus === status);
    }
    if (priority) {
      reports = reports.filter((r) => r.priority === priority);
    }
    if (roadLocation) {
      const loc = roadLocation.toLowerCase();
      reports = reports.filter((r) => (r.roadLocation || '').toLowerCase().includes(loc));
    }

    // Sort newest first
    reports.sort((a, b) => String(b.reportedAt || b.createdAt).localeCompare(String(a.reportedAt || a.createdAt)));

    // Calculate dynamic route incident counts
    const locationCounts = {};
    reports.forEach((r) => {
      const locKey = (r.roadLocation || '').trim().toLowerCase();
      if (locKey) {
        locationCounts[locKey] = (locationCounts[locKey] || 0) + 1;
      }
    });

    reports = reports.map((r) => {
      const locKey = (r.roadLocation || '').trim().toLowerCase();
      const count = locationCounts[locKey] || 1;
      return {
        ...r,
        routeIncidentCount: count,
        recommendRoadInspection: count >= 2,
      };
    });

    res.json({
      success: true,
      count: reports.length,
      data: reports,
    });
  } catch (error) {
    console.error('Error retrieving road reports:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve road reports', error: error.message });
  }
};

// 3. GET /api/road-reports/:id - Get single road report
exports.getRoadReportById = async (req, res) => {
  try {
    const { id } = req.params;
    const doc = await db.collection('roadReports').doc(id).get();
    if (!doc.exists) {
      return res.status(404).json({ success: false, message: 'Road report not found' });
    }
    res.json({ success: true, data: { id: doc.id, ...doc.data() } });
  } catch (error) {
    console.error('Error retrieving road report:', error);
    res.status(500).json({ success: false, message: 'Unable to retrieve road report', error: error.message });
  }
};

// 4. PUT /api/road-reports/:id - Maintenance team reviews, assigns tasks, updates status
exports.updateRoadReport = async (req, res) => {
  try {
    const { id } = req.params;
    const docRef = db.collection('roadReports').doc(id);
    const doc = await docRef.get();
    if (!doc.exists) {
      return res.status(404).json({ success: false, message: 'Road report not found' });
    }

    const currentData = doc.data();
    const {
      maintenanceStatus,
      priority,
      assignedTechnician,
      assignedTask,
      serviceNotes,
      confirmedDamageCause,
      isConfirmedByMaintenance,
      roadInspectionRecommended,
      roadInspectionNotes,
    } = req.body;

    const updateData = {
      updatedAt: timestamp(),
    };

    if (maintenanceStatus && ['Pending', 'In Progress', 'Completed'].includes(maintenanceStatus)) {
      updateData.maintenanceStatus = maintenanceStatus;
    }
    if (priority && ['Low', 'Medium', 'High', 'Critical'].includes(priority)) {
      updateData.priority = priority;
    }
    if (assignedTechnician !== undefined) {
      updateData.assignedTechnician = assignedTechnician ? String(assignedTechnician).trim() : null;
    }
    if (assignedTask !== undefined) {
      updateData.assignedTask = assignedTask ? String(assignedTask).trim() : null;
    }
    if (serviceNotes !== undefined) {
      updateData.serviceNotes = serviceNotes ? String(serviceNotes).trim() : null;
    }
    if (confirmedDamageCause !== undefined) {
      updateData.confirmedDamageCause = confirmedDamageCause ? String(confirmedDamageCause).trim() : null;
      updateData.isConfirmedByMaintenance = Boolean(confirmedDamageCause);
    }
    if (isConfirmedByMaintenance !== undefined) {
      updateData.isConfirmedByMaintenance = Boolean(isConfirmedByMaintenance);
    }
    if (roadInspectionRecommended !== undefined) {
      updateData.recommendRoadInspection = Boolean(roadInspectionRecommended);
    }
    if (roadInspectionNotes !== undefined) {
      updateData.roadInspectionNotes = roadInspectionNotes ? String(roadInspectionNotes).trim() : null;
    }

    const batch = db.batch();
    batch.update(docRef, updateData);

    // If marked Completed, resolve any linked alerts
    if (maintenanceStatus === 'Completed') {
      const alertsSnap = await db.collection('alerts')
        .where('roadReportId', '==', id)
        .get();
      alertsSnap.forEach((alertDoc) => {
        batch.update(alertDoc.ref, {
          status: 'Resolved',
          resolvedAt: timestamp(),
          resolutionNote: serviceNotes || 'Maintenance completed for road condition report.',
        });
      });
    }

    await batch.commit();

    const updatedDoc = await docRef.get();
    res.json({
      success: true,
      message: 'Road report updated successfully',
      data: { id: updatedDoc.id, ...updatedDoc.data() },
    });
  } catch (error) {
    console.error('Error updating road report:', error);
    res.status(500).json({ success: false, message: 'Unable to update road report', error: error.message });
  }
};

// 5. GET /api/road-reports/stats/summary - Admin & Maintenance summary analytics
exports.getRoadReportsSummary = async (req, res) => {
  try {
    const [reportsSnap, alertsSnap] = await Promise.all([
      db.collection('roadReports').get(),
      db.collection('alerts').get(),
    ]);

    const reports = documentData(reportsSnap);
    const alerts = documentData(alertsSnap);

    // Total Road Reports
    const totalRoadReports = reports.length;

    // Rough Road Locations (count of unique locations that experienced rough/hazardous conditions)
    const hazardousConditions = ['Rough', 'Potholes', 'Rocky', 'Muddy', 'Uneven'];
    const roughLocationsSet = new Set();
    const locationStats = {};

    reports.forEach((r) => {
      const loc = (r.roadLocation || 'Unknown').trim();
      if (!locationStats[loc]) {
        locationStats[loc] = {
          location: loc,
          totalReports: 0,
          damagedTyres: 0,
          criticalCount: 0,
          conditions: {},
          dumpers: new Set(),
          lastReportAt: r.reportedAt,
        };
      }
      locationStats[loc].totalReports += 1;
      if (r.dumperId) locationStats[loc].dumpers.add(r.dumperId);

      const hasDamage = r.tyreDamageObserved && r.tyreDamageObserved !== 'None';
      if (hasDamage) locationStats[loc].damagedTyres += 1;

      if (r.priority === 'Critical') locationStats[loc].criticalCount += 1;

      const cond = r.roadCondition || 'Unknown';
      locationStats[loc].conditions[cond] = (locationStats[loc].conditions[cond] || 0) + 1;

      if (hazardousConditions.includes(cond)) {
        roughLocationsSet.add(loc);
      }
    });

    // Tyres Reported Damaged
    const tyresReportedDamaged = reports.filter(
      (r) => r.tyreDamageObserved && r.tyreDamageObserved !== 'None'
    ).length;

    // Pending Inspections (Maintenance status is Pending or In Progress)
    const pendingInspections = reports.filter(
      (r) => r.maintenanceStatus === 'Pending' || r.maintenanceStatus === 'In Progress'
    ).length;

    // Critical Alerts (Critical road reports or active critical alerts)
    const criticalRoadReports = reports.filter((r) => r.priority === 'Critical').length;
    const criticalSystemAlerts = alerts.filter(
      (a) => a.category === 'Critical' && a.status !== 'Resolved'
    ).length;
    const criticalAlerts = Math.max(criticalRoadReports, criticalSystemAlerts);

    // Locations with highest number of tyre damage reports
    const locationRanking = Object.values(locationStats)
      .map((item) => ({
        location: item.location,
        totalReports: item.totalReports,
        damagedTyres: item.damagedTyres,
        criticalCount: item.criticalCount,
        dumperCount: item.dumpers.size,
        conditions: Object.keys(item.conditions),
        dominantCondition: Object.entries(item.conditions).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Unknown',
        recommendedRoadInspection: item.totalReports >= 2,
        recommendedAction:
          item.damagedTyres >= 2
            ? 'Urgent route inspection & surface regrading required'
            : item.totalReports >= 2
            ? 'Schedule road maintenance inspection'
            : 'Monitor road condition',
      }))
      .sort((a, b) => b.damagedTyres - a.damagedTyres || b.totalReports - a.totalReports);

    // Breakdown by Road Condition
    const conditionCounts = {
      Good: 0,
      Rough: 0,
      Potholes: 0,
      Rocky: 0,
      Muddy: 0,
      Uneven: 0,
    };
    reports.forEach((r) => {
      if (conditionCounts[r.roadCondition] !== undefined) {
        conditionCounts[r.roadCondition] += 1;
      }
    });

    // Breakdown by Maintenance Status
    const statusCounts = {
      Pending: reports.filter((r) => r.maintenanceStatus === 'Pending').length,
      'In Progress': reports.filter((r) => r.maintenanceStatus === 'In Progress').length,
      Completed: reports.filter((r) => r.maintenanceStatus === 'Completed').length,
    };

    // Repeated route alerts (routes with >= 2 reports)
    const repeatedRoutes = locationRanking.filter((l) => l.totalReports >= 2);

    res.json({
      success: true,
      data: {
        totalRoadReports,
        roughRoadLocations: roughLocationsSet.size,
        tyresReportedDamaged,
        pendingInspections,
        criticalAlerts,
        locationsWithHighestDamage: locationRanking,
        conditionCounts,
        statusCounts,
        repeatedRoutes,
        recentReports: reports
          .sort((a, b) => String(b.reportedAt).localeCompare(String(a.reportedAt)))
          .slice(0, 10),
      },
    });
  } catch (error) {
    console.error('Error generating road reports summary:', error);
    res.status(500).json({ success: false, message: 'Unable to generate summary', error: error.message });
  }
};
