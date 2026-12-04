const express = require('express');
const controller = require('../controllers/monitoringController');

const router = express.Router();

router.get('/dashboard', controller.getDashboard);
router.get('/road-conditions', controller.getRoadConditions);
router.post('/road-conditions', controller.saveRoadCondition);
router.post('/recommendations', controller.createRecommendation);
router.post('/tyres/:tyreId/readings', controller.createReading);
router.get('/tyres/:tyreId/readings', controller.getReadings);
router.post('/tyres/:tyreId/inspections', controller.createInspection);
router.get('/tyres/:tyreId/inspections', controller.getInspections);

module.exports = router;
