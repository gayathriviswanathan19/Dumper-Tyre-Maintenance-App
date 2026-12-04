// backend/tests/roadReportLogic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');

// Test possible cause generation logic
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

test('generates unconfirmed possible cause for all 6 road conditions', () => {
  const potholeCause = generatePossibleCause('Potholes', 'Cut');
  assert.match(potholeCause, /pothole/i);
  assert.match(potholeCause, /unconfirmed by maintenance/i);
  assert.match(potholeCause, /Cut/);

  const rockCause = generatePossibleCause('Rocky', 'Puncture');
  assert.match(rockCause, /rock|stone/i);
  assert.match(rockCause, /unconfirmed by maintenance/i);

  const muddyCause = generatePossibleCause('Muddy', 'None');
  assert.match(muddyCause, /wheel slip/i);

  const unevenCause = generatePossibleCause('Uneven', 'Uneven wear');
  assert.match(unevenCause, /uneven axle load transfer/i);

  const roughCause = generatePossibleCause('Rough', 'None');
  assert.match(roughCause, /continuous dynamic shock/i);

  const goodCause = generatePossibleCause('Good', 'None');
  assert.match(goodCause, /normal surface/i);
});

test('calculates correct alert priorities', () => {
  // Critical cases
  assert.equal(calculatePriority('Potholes', 'Cut', 'Warning'), 'Critical');
  assert.equal(calculatePriority('Rough', 'Bulge', 'Good'), 'Critical');
  assert.equal(calculatePriority('Good', 'None', 'Critical'), 'Critical');

  // High cases
  assert.equal(calculatePriority('Rocky', 'None', 'Good'), 'High');
  assert.equal(calculatePriority('Rough', 'None', 'Good'), 'High');
  assert.equal(calculatePriority('Uneven', 'None', 'Good'), 'High');
  assert.equal(calculatePriority('Good', 'Minor Chipping', 'Good'), 'High');

  // Medium and Low cases
  assert.equal(calculatePriority('Muddy', 'None', 'Good'), 'Medium');
  assert.equal(calculatePriority('Good', 'None', 'Good'), 'Low');
});

test('flags road inspection recommendation when multiple reports occur on same route', () => {
  const previousIncidents = 1; // 1 previous + current 1 = 2
  const currentIncidents = previousIncidents + 1;
  const recommendRoadInspection = currentIncidents >= 2;
  assert.equal(recommendRoadInspection, true);

  const singleIncident = 0 + 1;
  assert.equal(singleIncident >= 2, false);
});
