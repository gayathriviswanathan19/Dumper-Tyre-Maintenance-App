// backend/routes/roadReportRoutes.js
const express = require('express');
const router = express.Router();
const controller = require('../controllers/roadReportController');

router.post('/', controller.createRoadReport);
router.get('/', controller.getAllRoadReports);
router.get('/stats/summary', controller.getRoadReportsSummary);
router.get('/:id', controller.getRoadReportById);
router.put('/:id', controller.updateRoadReport);
router.patch('/:id', controller.updateRoadReport);

module.exports = router;
