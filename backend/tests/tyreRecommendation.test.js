const test = require('node:test');
const assert = require('node:assert/strict');
const { ROAD_CONDITIONS, recommendTyre } = require('../utils/tyreRecommendation');

test('returns an advisory recommendation for every supported road condition', () => {
  for (const roadCondition of Object.keys(ROAD_CONDITIONS)) {
    const result = recommendTyre({ roadCondition });
    assert.equal(result.selectedRoadCondition, roadCondition);
    assert.ok(result.recommendedTyreCategory);
    assert.ok(result.recommendedTreadCharacteristics);
    assert.ok(result.mainReason);
    assert.ok(result.potentialRisks.length > 0);
    assert.ok(result.importantInspectionPoints.length > 0);
    assert.equal(result.status, 'More information required');
    assert.match(result.verificationNote, /manufacturer specifications/i);
  }
});

test('reports provisional status when all vehicle context is supplied', () => {
  const result = recommendTyre({
    roadCondition: 'Rocky and sharp-stone terrain',
    dumperType: 'Off-highway dumper',
    loadCategory: 'High',
    operatingEnvironment: 'Open-pit mine',
    intendedUsage: 'Haulage',
  });
  assert.equal(result.status, 'Provisional recommendation');
  assert.ok(result.potentialRisks.some((risk) => /load/i.test(risk)));
});

test('requires load verification when the vehicle is overloaded', () => {
  const result = recommendTyre({
    roadCondition: 'Hard-packed mine roads',
    dumperType: 'Haul dumper',
    loadCategory: 'Overload',
    operatingEnvironment: 'Mine',
    intendedUsage: 'Haulage',
  });
  assert.equal(result.status, 'More information required');
  assert.ok(result.missingInformation.some((item) => /overloaded/i.test(item)));
});

test('does not recommend a category for an unsupported surface', () => {
  const result = recommendTyre({ roadCondition: 'Unknown surface' });
  assert.equal(result.status, 'More information required');
  assert.equal(result.recommendedTyreCategory, undefined);
});
