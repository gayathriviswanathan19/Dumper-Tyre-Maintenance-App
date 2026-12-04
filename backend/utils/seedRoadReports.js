// backend/utils/seedRoadReports.js
// Seeds realistic road condition reports, alerts, and repeat-route incidents
// Usage: node utils/seedRoadReports.js

require('dotenv').config({ path: '../.env' });
const { db } = require('../config/firebase');

// Sample Base64 SVG data URIs for offline, crystal-clear road & tyre damage previews
const SAMPLE_PHOTOS = {
  potholeDamage: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="%231e293b"/><path d="M40 180 Q120 120 200 170 T360 160 L380 240 L20 240 Z" fill="%23334155"/><ellipse cx="180" cy="190" rx="90" ry="38" fill="%230f172a"/><ellipse cx="180" cy="190" rx="70" ry="25" fill="%23020617"/><circle cx="280" cy="100" r="60" fill="%231e293b" stroke="%23f97316" stroke-width="8"/><circle cx="280" cy="100" r="30" fill="%23475569"/><line x1="270" y1="50" x2="260" y2="80" stroke="%23ef4444" stroke-width="5"/><text x="20" y="35" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">HAUL ROAD SECTOR 4: SEVERE POTHOLE</text><text x="20" y="55" fill="%2394a3b8" font-family="sans-serif" font-size="11">Tyre pinch cut observed at rim bead</text></svg>',
  rockDamage: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="%231e293b"/><polygon points="30,220 80,140 140,230" fill="%23475569"/><polygon points="120,230 180,120 260,240" fill="%23334155"/><polygon points="230,230 300,100 370,240" fill="%2364748b"/><circle cx="140" cy="90" r="55" fill="%230f172a" stroke="%23eab308" stroke-width="8"/><path d="M125 65 L155 110 M155 70 L125 105" stroke="%23ef4444" stroke-width="4"/><text x="20" y="35" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">QUARRY PIT ROUTE B: SHARP ROCK TERRAIN</text><text x="20" y="55" fill="%2394a3b8" font-family="sans-serif" font-size="11">Tread gouging and stone drilling risk</text></svg>',
  mudSlip: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="%231e293b"/><path d="M0 160 C100 130 200 200 400 150 L400 260 L0 260 Z" fill="%23422006"/><circle cx="200" cy="140" r="65" fill="%231c1917" stroke="%23ca8a04" stroke-width="6"/><circle cx="200" cy="140" r="28" fill="%2378716c"/><text x="20" y="35" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">CRUSHER ACCESS: DEEP MUD & WHEEL SLIP</text><text x="20" y="55" fill="%2394a3b8" font-family="sans-serif" font-size="11">Submerged ruts & lateral tyre drag</text></svg>',
  unevenRamp: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="260" viewBox="0 0 400 260"><rect width="400" height="260" fill="%231e293b"/><path d="M0 240 L400 130 L400 260 L0 260 Z" fill="%23334155"/><rect x="180" y="90" width="70" height="90" rx="10" transform="rotate(-15 215 135)" fill="%230f172a" stroke="%2338bdf8" stroke-width="6"/><text x="20" y="35" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">NORTH OVERBURDEN RAMP: UNEVEN GRADE</text><text x="20" y="55" fill="%2394a3b8" font-family="sans-serif" font-size="11">Asymmetrical shoulder load & ply shear</text></svg>',
};

const demoRoadReports = [
  {
    dumperId: 'D-101',
    roadLocation: 'Main Haul Road Sector 4',
    roadCondition: 'Potholes',
    tyrePosition: 'Front Left',
    tyreDamageObserved: 'Cut',
    tyrePressure: 82,
    tyreCondition: 'Critical',
    photoUrl: SAMPLE_PHOTOS.potholeDamage,
    reportedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString(), // 25 mins ago
    operatorName: 'Ravi Kumar',
    operatorEmail: 'operator@tyrex.com',
    additionalNotes: 'Severe pothole crater near culvert mile marker 2.4. Hard impact felt in cab.',
    priority: 'Critical',
    maintenanceStatus: 'Pending',
    possibleCause: 'Possible impact pinch / rim flange cut / carcass break caused by pothole strike (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: false,
    confirmedDamageCause: null,
    serviceNotes: null,
    assignedTechnician: null,
    assignedTask: null,
    routeIncidentCount: 2,
    recommendRoadInspection: true,
    roadInspectionRecommendation: 'Repeated tyre damage detected on "Main Haul Road Sector 4" (2 reports). Road inspection and surface grading strongly recommended.',
  },
  {
    dumperId: 'D-102',
    roadLocation: 'Main Haul Road Sector 4',
    roadCondition: 'Potholes',
    tyrePosition: 'Middle Left',
    tyreDamageObserved: 'Bulge',
    tyrePressure: 68,
    tyreCondition: 'Critical',
    photoUrl: SAMPLE_PHOTOS.potholeDamage,
    reportedAt: new Date(Date.now() - 140 * 60 * 1000).toISOString(), // ~2.3 hours ago
    operatorName: 'Karthik Raja',
    operatorEmail: 'karthik@tyrex.com',
    additionalNotes: 'Carcass sidewall bulging after crossing flooded pothole section.',
    priority: 'Critical',
    maintenanceStatus: 'In Progress',
    possibleCause: 'Possible impact pinch / rim flange cut / carcass break caused by pothole strike (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: true,
    confirmedDamageCause: 'Confirmed internal ply cord fracture from shock impact with deep submerged pothole edge.',
    serviceNotes: 'Dumper pulled into bay 2. Wheel dismounted for bead and cord integrity inspection.',
    assignedTechnician: 'Arun Singh',
    assignedTask: 'Tyre Replacement',
    routeIncidentCount: 2,
    recommendRoadInspection: true,
    roadInspectionRecommendation: 'Repeated tyre damage detected on "Main Haul Road Sector 4" (2 reports). Road inspection and surface grading strongly recommended.',
  },
  {
    dumperId: 'D-101',
    roadLocation: 'Quarry Pit Route B',
    roadCondition: 'Rocky',
    tyrePosition: 'Rear Right',
    tyreDamageObserved: 'Tread Separation',
    tyrePressure: 89,
    tyreCondition: 'Warning',
    photoUrl: SAMPLE_PHOTOS.rockDamage,
    reportedAt: new Date(Date.now() - 320 * 60 * 1000).toISOString(),
    operatorName: 'Ravi Kumar',
    operatorEmail: 'operator@tyrex.com',
    additionalNotes: 'Sharp blast rock spilled on incline. Deep cut across center tread lugs.',
    priority: 'High',
    maintenanceStatus: 'Pending',
    possibleCause: 'Possible sharp stone penetration / tread cutting / rock drilling (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: false,
    confirmedDamageCause: null,
    serviceNotes: null,
    assignedTechnician: null,
    assignedTask: null,
    routeIncidentCount: 2,
    recommendRoadInspection: true,
    roadInspectionRecommendation: 'Repeated tyre damage detected on "Quarry Pit Route B" (2 reports). Road inspection and surface grading strongly recommended.',
  },
  {
    dumperId: 'D-103',
    roadLocation: 'Quarry Pit Route B',
    roadCondition: 'Rocky',
    tyrePosition: 'Rear Left',
    tyreDamageObserved: 'Puncture',
    tyrePressure: 74,
    tyreCondition: 'Critical',
    photoUrl: SAMPLE_PHOTOS.rockDamage,
    reportedAt: new Date(Date.now() - 480 * 60 * 1000).toISOString(),
    operatorName: 'Senthil Nathan',
    operatorEmail: 'senthil@tyrex.com',
    additionalNotes: 'Rock puncture between tread blocks. Pressure dropping 2 PSI per hour.',
    priority: 'Critical',
    maintenanceStatus: 'In Progress',
    possibleCause: 'Possible sharp stone penetration / tread cutting / rock drilling (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: false,
    confirmedDamageCause: null,
    serviceNotes: 'Dispatched mobile tyre truck with patch kit and nitrogen booster.',
    assignedTechnician: 'Suresh Babu',
    assignedTask: 'Puncture Repair',
    routeIncidentCount: 2,
    recommendRoadInspection: true,
    roadInspectionRecommendation: 'Repeated tyre damage detected on "Quarry Pit Route B" (2 reports). Road inspection and surface grading strongly recommended.',
  },
  {
    dumperId: 'D-102',
    roadLocation: 'Crusher Access Incline',
    roadCondition: 'Muddy',
    tyrePosition: 'Front Right',
    tyreDamageObserved: 'None',
    tyrePressure: 95,
    tyreCondition: 'Good',
    photoUrl: SAMPLE_PHOTOS.mudSlip,
    reportedAt: new Date(Date.now() - 720 * 60 * 1000).toISOString(),
    operatorName: 'Ravi Kumar',
    operatorEmail: 'operator@tyrex.com',
    additionalNotes: 'Heavy rain created deep soft mud ruts. Slippage observed but no structural tyre damage.',
    priority: 'Medium',
    maintenanceStatus: 'Completed',
    possibleCause: 'Possible excessive wheel slip / hidden obstacle impact / sidewall abrasion (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: true,
    confirmedDamageCause: 'Inspection confirmed no bead or casing damage. Washed off mud build-up from valve stem.',
    serviceNotes: 'Visual inspection complete. Tyre tread depth measured at 88%. Cleared for operation.',
    assignedTechnician: 'Arun Singh',
    assignedTask: 'Visual Inspection',
    routeIncidentCount: 1,
    recommendRoadInspection: false,
    roadInspectionRecommendation: null,
  },
  {
    dumperId: 'D-103',
    roadLocation: 'North Overburden Ramp',
    roadCondition: 'Uneven',
    tyrePosition: 'Middle Right',
    tyreDamageObserved: 'Sidewall Crack',
    tyrePressure: 84,
    tyreCondition: 'Warning',
    photoUrl: SAMPLE_PHOTOS.unevenRamp,
    reportedAt: new Date(Date.now() - 960 * 60 * 1000).toISOString(),
    operatorName: 'Karthik Raja',
    operatorEmail: 'karthik@tyrex.com',
    additionalNotes: 'Severe camber on right side of ramp causing excessive outer tyre load.',
    priority: 'High',
    maintenanceStatus: 'Pending',
    possibleCause: 'Possible uneven axle load transfer / lateral shear / irregular shoulder wear (Reported; unconfirmed by maintenance)',
    isConfirmedByMaintenance: false,
    confirmedDamageCause: null,
    serviceNotes: null,
    assignedTechnician: null,
    assignedTask: null,
    routeIncidentCount: 1,
    recommendRoadInspection: false,
    roadInspectionRecommendation: null,
  },
];

async function seedRoadReports() {
  console.log('🚧 Starting Road Condition Reports & Maintenance Alerts seeding...');

  for (const report of demoRoadReports) {
    const reportRef = db.collection('roadReports').doc();
    const data = {
      ...report,
      createdAt: report.reportedAt,
      updatedAt: report.reportedAt,
    };
    await reportRef.set(data);
    console.log(`✅ Road report created: ${report.dumperId} on ${report.roadLocation} (${report.priority})`);

    // Create corresponding alert in alerts collection
    const isCritical = report.priority === 'Critical';
    const alertRef = db.collection('alerts').doc();
    await alertRef.set({
      dumperId: report.dumperId,
      tyrePosition: report.tyrePosition,
      category: isCritical ? 'Critical' : report.priority === 'High' ? 'Warning' : 'Info',
      priority: report.priority,
      message: `${isCritical ? 'CRITICAL ' : ''}Road Alert: ${report.dumperId} on ${report.roadLocation} (${report.roadCondition})`,
      details: `Condition: ${report.roadCondition} | Tyre: ${report.tyrePosition} | Damage: ${report.tyreDamageObserved}. ${report.possibleCause}`,
      reason: report.possibleCause,
      nextAction: isCritical
        ? 'Immediate inspection required. Verify tyre integrity before return to rough haul.'
        : 'Review road report, check tyre wear, and assign maintenance task.',
      roadReportId: reportRef.id,
      status: report.maintenanceStatus === 'Completed' ? 'Resolved' : 'Active',
      isRead: report.maintenanceStatus === 'Completed',
      createdAt: report.reportedAt,
      recommendRoadInspection: report.recommendRoadInspection,
    });
    console.log(`   🔔 Alert generated for ${report.dumperId} (${alertRef.id})`);
  }

  console.log('\n🎉 Successfully seeded Road Condition Reports & Maintenance Alerts!');
}

if (require.main === module) {
  seedRoadReports()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Error seeding road reports:', err);
      process.exit(1);
    });
}

module.exports = { seedRoadReports, demoRoadReports };
