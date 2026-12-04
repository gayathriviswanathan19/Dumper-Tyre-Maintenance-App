// backend/controllers/damageController.js

const { db } = require('../config/firebase');

// POST /api/damage-reports
exports.createDamageReport = async (req, res) => {
  try {
    const { tyreId, damageType, severity, description } = req.body;
    if (!tyreId || typeof damageType !== 'string' || !damageType.trim() ||
        !['Low', 'Medium', 'High', 'Critical'].includes(severity) ||
        typeof description !== 'string' || !description.trim()) {
      return res.status(400).json({ success: false, message: 'Tyre ID, damage type, supported severity, and description are required' });
    }
    const tyreRef = db.collection('tyres').doc(tyreId);
    const tyreSnapshot = await tyreRef.get();
    if (!tyreSnapshot.exists) {
      return res.status(404).json({ success: false, message: 'Tyre not found' });
    }
    const tyre = tyreSnapshot.data();
    const reportedAt = new Date().toISOString();
    const data = {
      tyreId,
      dumperId: tyre.dumperId,
      damageType,
      severity,
      description: description.trim(),
      reportedAt,
    };
    const batch = db.batch();
    const reportRef = db.collection('damageReports').doc();
    batch.set(reportRef, data);
    const critical = severity === 'High' || severity === 'Critical';
    const status = critical ? 'Critical' : 'Warning';
    const statusPriority = { Good: 0, Warning: 1, Critical: 2 };
    const currentPriority = statusPriority[tyre.status];
    const reportPriority = statusPriority[status];
    batch.update(tyreRef, {
      condition: 'Damaged',
      status: currentPriority !== undefined && currentPriority > reportPriority ? tyre.status : status,
    });
    const alertRef = db.collection('alerts').doc();
    batch.set(alertRef, {
      tyreId,
      dumperId: tyre.dumperId,
      category: critical ? 'Critical' : 'Warning',
      message: `${critical ? 'Critical' : 'Reported'} tyre damage: ${damageType}`,
      details: data.description,
      reason: `Damage was manually reported with ${severity.toLowerCase()} severity; physical defects are not inferred from sensor readings.`,
      nextAction: critical
        ? 'Follow the site safety procedure and obtain a qualified tyre inspection before continued operation.'
        : 'Arrange a qualified inspection and maintenance review.',
      status: 'Active',
      isRead: false,
      createdAt: reportedAt,
    });
    await batch.commit();
    res.status(201).json({ success: true, message: 'Damage report submitted', reportId: reportRef.id });
  } catch (error) {
    console.error('Error submitting tyre damage report:', error);
    res.status(500).json({ success: false, message: 'Unable to submit tyre damage report' });
  }
};

// GET /api/damage-reports
exports.getAllDamageReports = async (req, res) => {
  try {
    const snapshot = await db.collection('damageReports').orderBy('reportedAt', 'desc').get();
    const reports = [];
    snapshot.forEach(doc => reports.push({ id: doc.id, ...doc.data() }));
    res.json({ success: true, data: reports });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
