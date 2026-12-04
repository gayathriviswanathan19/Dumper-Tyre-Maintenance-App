const ROAD_CONDITIONS = {
  'Rocky and sharp-stone terrain': {
    category: 'Heavy-duty, cut- and puncture-resistant mining tyre',
    tread: 'Cut-resistant tread compound and a tread pattern approved for rocky mine haulage',
    reason: 'Sharp rock increases the risk of cuts, punctures, and impact damage.',
    risks: 'A tyre not designed for sharp rock may be more vulnerable to cuts, punctures, and impact damage.',
    inspections: ['Cuts and embedded stones', 'Sidewall and impact damage', 'Tread chunking', 'Pressure against the approved operating specification'],
  },
  'Rough and uneven terrain': {
    category: 'Durable, impact-resistant off-highway tyre',
    tread: 'A robust tread and casing intended for uneven surfaces and the vehicle duty cycle',
    reason: 'Uneven terrain increases repeated impact and irregular wear exposure.',
    risks: 'An unsuitable tyre may be exposed to impact damage and accelerated or uneven wear.',
    inspections: ['Impact marks and sidewalls', 'Uneven wear', 'Tread damage', 'Pressure against the approved operating specification'],
  },
  'Muddy and soft ground': {
    category: 'Off-highway tyre approved for muddy, soft-ground operation',
    tread: 'A traction-oriented, self-cleaning pattern suitable for the vehicle and ground-bearing requirements',
    reason: 'Soft, muddy ground calls for suitable traction without exceeding the tyre and vehicle limits.',
    risks: 'An unsuitable pattern may provide inadequate traction or be inappropriate for the vehicle load and ground conditions.',
    inspections: ['Tread blockage and damage', 'Traction and visible slip indicators', 'Sidewall condition', 'Load and flotation requirements'],
  },
  'Sandy terrain': {
    category: 'Off-highway tyre approved for soft, sandy ground',
    tread: 'A soft-ground tread and footprint selected for the vehicle, load, and site requirements',
    reason: 'Loose sand requires a tyre configuration matched to soft-ground operation and actual vehicle loading.',
    risks: 'An unsuitable tyre may have inadequate soft-ground mobility or may not meet load requirements.',
    inspections: ['Tread and casing condition', 'Signs of excessive slip or heat', 'Actual vehicle load', 'Manufacturer-approved operating limits'],
  },
  'Wet and slippery surfaces': {
    category: 'Tyre approved for the wet operating environment and vehicle duty',
    tread: 'A traction-oriented tread pattern approved for the surface and applicable operating conditions',
    reason: 'Wet or slippery surfaces increase the importance of suitable traction and site-approved operation.',
    risks: 'An unsuitable tyre or operating practice may reduce available traction on slippery surfaces.',
    inspections: ['Tread condition and damage', 'Visible wear or contamination', 'Site restrictions', 'Manufacturer-approved application'],
  },
  'Hard-packed mine roads': {
    category: 'Mine-haul-road tyre matched to the haul-road duty cycle',
    tread: 'A wear- and heat-management design approved for the actual haul-road conditions',
    reason: 'Hard-packed haul roads can increase tread wear and heat exposure over repeated duty cycles.',
    risks: 'A tyre unsuited to the haul-road duty cycle may experience unsuitable wear or heat exposure.',
    inspections: ['Tread wear pattern', 'Heat-related signs or damage', 'Road surface condition', 'Operating cycle and load'],
  },
  'Smooth paved roads': {
    category: 'Tyre approved for the paved surface, operating speed, and vehicle load',
    tread: 'A surface-appropriate tread selected within the tyre maker’s speed and load ratings',
    reason: 'Paved operation requires a tyre approved for the actual surface, speed, and loaded vehicle.',
    risks: 'A tyre not approved for the speed, load, or surface may be operated outside its intended application.',
    inspections: ['Tread wear and condition', 'Load and speed rating compatibility', 'Heat-related signs', 'Manufacturer application approval'],
  },
};

const OPTIONAL_CONTEXT = ['dumperType', 'loadCategory', 'operatingEnvironment', 'intendedUsage'];

function recommendTyre(input = {}) {
  const rule = ROAD_CONDITIONS[input.roadCondition];
  if (!rule) {
    return {
      status: 'More information required',
      missingInformation: ['Select one of the supported road conditions.'],
      note: 'Final selection must be verified against tyre manufacturer specifications and site requirements.',
    };
  }

  const missingInformation = OPTIONAL_CONTEXT
    .filter((key) => !String(input[key] || '').trim())
    .map((key) => ({
      dumperType: 'Dumper type',
      loadCategory: 'Vehicle load category',
      operatingEnvironment: 'Operating environment',
      intendedUsage: 'Intended usage',
    }[key]));
  if (input.loadCategory === 'Overload') {
    missingInformation.unshift('Confirm that actual axle and tyre loads are within the approved ratings; do not operate overloaded.');
  }

  const risks = [rule.risks];
  if (input.loadCategory === 'High' || input.loadCategory === 'Overload') {
    risks.push('Confirm actual axle and tyre loads remain within the applicable manufacturer ratings.');
  }
  if (!input.loadCategory) {
    risks.push('Load category is unknown; tyre load suitability cannot yet be assessed.');
  }

  return {
    selectedRoadCondition: input.roadCondition,
    recommendedTyreCategory: rule.category,
    recommendedTreadCharacteristics: rule.tread,
    mainReason: rule.reason,
    potentialRisks: risks,
    importantInspectionPoints: rule.inspections,
    status: missingInformation.length ? 'More information required' : 'Provisional recommendation',
    confidence: missingInformation.length
      ? 'Limited: road condition supplied; vehicle context is incomplete'
      : 'Moderate: operating context supplied; manufacturer fitment is not verified',
    missingInformation,
    verificationNote: 'General category guidance only. Verify final selection, fitment, load and speed ratings, pressure, and operating limits against the tyre and vehicle manufacturer specifications and site requirements.',
  };
}

module.exports = { ROAD_CONDITIONS, recommendTyre };
