const { db } = require('../config/firebase');

// GET /api/maintenance - Get all maintenance records
exports.getAllMaintenance = async (req, res) => {
  try {
    const recordsSnapshot = await db.collection('maintenanceRecords').orderBy('date', 'desc').get();
    const records = [];
    recordsSnapshot.forEach((doc) => {
      records.push({ id: doc.id, ...doc.data() });
    });
    res.json({ success: true, data: records });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// POST /api/maintenance - Add a maintenance record
exports.createMaintenance = async (req, res) => {
  try {
    const recordData = { ...req.body };
    
    // Basic validation
    if (typeof recordData.tyreId !== 'string' || !recordData.tyreId.trim() ||
        typeof recordData.serviceType !== 'string' || !recordData.serviceType.trim() ||
        typeof recordData.technician !== 'string' || !recordData.technician.trim()) {
      return res.status(400).json({ success: false, message: 'Tyre ID, Service Type, and Technician are required' });
    }
    if (recordData.cost !== undefined && (!Number.isFinite(recordData.cost) || recordData.cost < 0)) {
      return res.status(400).json({ success: false, message: 'Maintenance cost must be a non-negative number' });
    }

    const tyreRef = db.collection('tyres').doc(recordData.tyreId);
    const tyreSnapshot = await tyreRef.get();
    if (!tyreSnapshot.exists) {
      return res.status(404).json({ success: false, message: 'Tyre not found' });
    }
    recordData.dumperId = tyreSnapshot.data().dumperId;

    if (!recordData.date) {
      recordData.date = new Date().toISOString();
    }
    if (Number.isNaN(Date.parse(recordData.date))) {
      return res.status(400).json({ success: false, message: 'Maintenance date must be valid' });
    }
    if (recordData.nextServiceDate && Number.isNaN(Date.parse(recordData.nextServiceDate))) {
      return res.status(400).json({ success: false, message: 'Next service date must be a valid date' });
    }
    const batch = db.batch();
    const recordRef = db.collection('maintenanceRecords').doc();
    batch.set(recordRef, recordData);
    batch.update(tyreRef, {
      lastServiceDate: recordData.date,
      nextServiceDate: recordData.nextServiceDate || null,
    });
    await batch.commit();

    res.status(201).json({ success: true, message: 'Maintenance record added successfully', recordId: recordRef.id });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// PUT /api/maintenance/:id - Update a maintenance record
exports.updateMaintenance = async (req, res) => {
  try {
    const recordId = req.params.id;
    const updateData = req.body;
    
    await db.collection('maintenanceRecords').doc(recordId).update(updateData);
    res.json({ success: true, message: 'Maintenance record updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
