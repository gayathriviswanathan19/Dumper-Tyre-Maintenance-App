const { db } = require('../config/firebase');
const { determineReadingStatus } = require('./monitoringController');

// GET /api/tyres - Get all tyres
exports.getAllTyres = async (req, res) => {
  try {
    const tyresSnapshot = await db.collection('tyres').get();
    const tyres = [];
    tyresSnapshot.forEach((doc) => {
      tyres.push({ id: doc.id, ...doc.data() });
    });
    res.json({ success: true, data: tyres });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// GET /api/tyres/:id - Get a single tyre
exports.getTyreById = async (req, res) => {
  try {
    const tyreId = req.params.id;
    const doc = await db.collection('tyres').doc(tyreId).get();
    if (!doc.exists) {
      return res.status(404).json({ success: false, message: 'Tyre not found' });
    }
    res.json({ success: true, data: { id: doc.id, ...doc.data() } });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/tyres - Add a new tyre
exports.createTyre = async (req, res) => {
  try {
    const tyreData = req.body;
    
    // Set default initial status if not provided
    if (!tyreData.status) tyreData.status = 'Good';
    if (!tyreData.condition) tyreData.condition = 'Good';
    
    const tyreId = tyreData.tyreId;
    let docRef;

    if (tyreId) {
      docRef = db.collection('tyres').doc(tyreId);
      await docRef.set(tyreData);
    } else {
      docRef = await db.collection('tyres').add(tyreData);
    }

    res.status(201).json({ success: true, message: 'Tyre added successfully', tyreId: tyreId || docRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/tyres/:id - Update tyre details
exports.updateTyre = async (req, res) => {
  try {
    const tyreId = req.params.id;
    const updateData = req.body;
    
    await db.collection('tyres').doc(tyreId).update(updateData);
    res.json({ success: true, message: 'Tyre updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/tyres/:id/pressure - Update pressure & auto-calculate status
exports.updatePressure = async (req, res) => {
  try {
    const tyreId = req.params.id;
    const { pressure } = req.body;

    if (typeof pressure !== 'number' || !Number.isFinite(pressure) || pressure < 0) {
      return res.status(400).json({ success: false, message: 'Pressure must be a valid non-negative number' });
    }

    const tyreRef = db.collection('tyres').doc(tyreId);
    const tyreSnapshot = await tyreRef.get();
    if (!tyreSnapshot.exists) {
      return res.status(404).json({ success: false, message: 'Tyre not found' });
    }

    const tyre = { id: tyreSnapshot.id, ...tyreSnapshot.data() };
    const measuredAt = new Date().toISOString();
    const reading = { tyreId, dumperId: tyre.dumperId, pressure, measuredAt, source: 'Manual' };
    const evaluation = determineReadingStatus(tyre, reading);
    const batch = db.batch();
    const readingRef = db.collection('tyreReadings').doc();
    batch.set(readingRef, {
      ...reading,
      status: evaluation.status,
      reasons: evaluation.reasons,
    });
    const updateData = { pressure, latestReadingAt: measuredAt };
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
      updateData.status = evaluation.status;
      if (!['Damaged', 'Needs inspection'].includes(tyre.condition)) {
        updateData.condition = evaluation.status;
      }
    }
    batch.update(tyreRef, updateData);
    if (evaluation.status === 'Warning' || evaluation.status === 'Critical') {
      const alertRef = db.collection('alerts').doc();
      batch.set(alertRef, {
        tyreId,
        dumperId: tyre.dumperId,
        category: evaluation.status,
        message: `${evaluation.status} tyre pressure reading requires inspection`,
        details: evaluation.reasons.join(' '),
        reason: evaluation.reasons.join(' '),
        nextAction: evaluation.status === 'Critical'
          ? 'Follow the site safety procedure and arrange a qualified inspection before continued operation.'
          : 'Inspect the tyre and verify pressure against manufacturer specifications.',
        status: 'Active',
        isRead: false,
        createdAt: measuredAt,
      });
    }
    await batch.commit();

    const status = evaluation.status;
    const reason = evaluation.reasons.join(' ') || 'No manufacturer pressure limits are configured; reading is unclassified.';
    res.json({
      success: true,
      message: 'Pressure reading recorded',
      data: {
        pressure,
        status,
        reason,
        readingId: readingRef.id,
        measuredAt,
      },
    });
  } catch (error) {
    console.error('Error recording pressure reading:', error);
    res.status(500).json({ success: false, message: 'Unable to record pressure reading' });
  }
};
