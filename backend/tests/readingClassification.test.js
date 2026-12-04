const test = require('node:test');
const assert = require('node:assert/strict');
const { determineReadingStatus } = require('../controllers/monitoringController');

test('keeps readings unclassified when applicable manufacturer limits are missing', () => {
  assert.equal(determineReadingStatus({}, { pressure: 100 }).status, 'Unclassified');
  assert.equal(determineReadingStatus({}, { temperature: 80 }).status, 'Unclassified');
});

test('classifies only against configured manufacturer limits', () => {
  const tyre = {
    manufacturerSpecifications: {
      pressureLimits: { min: 80, max: 120, criticalMin: 60, criticalMax: 140 },
      temperatureLimits: { max: 100, criticalMax: 120 },
    },
  };
  assert.equal(determineReadingStatus(tyre, { pressure: 100 }).status, 'Good');
  assert.equal(determineReadingStatus(tyre, { pressure: 70 }).status, 'Warning');
  assert.equal(determineReadingStatus(tyre, { pressure: 50 }).status, 'Critical');
  assert.equal(determineReadingStatus(tyre, { temperature: 130 }).status, 'Critical');
});
