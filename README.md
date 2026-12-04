# TYREX — Dumper Tyre Maintenance & Operation App

> A mobile application for recording and reviewing tyre maintenance data for mining/construction dumpers.  
> Built for college/hackathon project demonstration.

---

## Problem Statement

Mining and construction dumpers operate in extreme conditions. Tyre failures lead to:
- Vehicle breakdowns and production loss
- Safety hazards for operators
- High emergency repair costs

There is currently no easy way for operators to monitor tyre health in real time.

---

## Objective

Build a mobile application that helps operators and maintenance teams:
- Review recorded tyre pressure, tread, and condition
- Classify readings only when tyre-specific manufacturer limits are configured
- Create and manage maintenance records
- Receive alerts before problems escalate

---

## Features

| Feature | Description |
|---------|-------------|
| ✅ Login with Roles | Admin, Operator, Maintenance |
| ✅ Dashboard | Tyre stats, recent alerts |
| ✅ Dumper List | Searchable list of all dumpers |
| ✅ Tyre Layout | Visual 6-tyre diagram per dumper |
| ✅ Tyre Details | Full info — pressure, tread, condition |
| ✅ Update Pressure | Records a manual reading; classifies only with configured manufacturer limits |
| ✅ Auto Alerts | Alert created automatically on Critical/Warning |
| ✅ Report Damage | Type, severity, description |
| ✅ Add Maintenance | Service records saved to Firebase |
| ✅ Replace Tyre | With confirmation, history preserved |
| ✅ Alerts Screen | Critical/Warning/Resolved tabs |
| ✅ Maintenance History | Full maintenance log |
| ✅ Profile Screen | Role info, permissions, logout |
| ✅ Operator Road Reporting | Mobile app form: Dumper ID, Route, Condition (6 types), Tyre position, Damage, Pressure, Photo upload, Timestamp |
| ✅ Maintenance Road Alerts | Centralized maintenance dashboard with priority highlights, unconfirmed vs confirmed causes, photo modal |
| ✅ Maintenance Task Monitoring | Assign inspection/repair tasks, update status (Pending/In Progress/Completed), add service notes, confirm causes |
| ✅ Route Repeat Damage Tracking | Detects multiple incidents on same route & recommends road surface inspection/grading |
| ✅ Admin Road Dashboard | 5 summary cards (Total Reports, Rough Locations, Damaged Tyres, Pending Inspections, Critical Alerts) & Route incident chart |
| ✅ React Web Dashboard | Rich live web dashboard with Role switcher served directly by Express at `/dashboard` |

---

## Technology Stack

### Mobile
- React Native
- Expo
- JavaScript
- React Navigation (Bottom Tabs + Stack)
- Axios (HTTP client)
- AsyncStorage (session persistence)

### Backend
- Node.js
- Express.js
- Firebase Admin SDK

### Database
- Firebase Firestore

---

## Architecture

```
Mobile App (Expo React Native)
        ↓  HTTP/Axios
Express.js REST API (Node.js)
        ↓  Firebase Admin SDK
Firebase Firestore (Database)
```

---

## Project Structure

```
dumper-tyre-maintenance/
│
├── mobile/
│   ├── App.js                    ← Entry point
│   ├── app.json
│   ├── package.json
│   │
│   ├── constants/
│   │   ├── colors.js             ← Color palette
│   │   └── tyreThresholds.js     ← Pressure/tread thresholds
│   │
│   ├── navigation/
│   │   └── AppNavigator.js       ← Bottom tabs + Stack
│   │
│   ├── screens/
│   │   ├── LoginScreen.js
│   │   ├── HomeScreen.js
│   │   ├── DumperListScreen.js
│   │   ├── DumperDetailScreen.js
│   │   ├── TyreDetailScreen.js
│   │   ├── UpdatePressureScreen.js
│   │   ├── ReportDamageScreen.js
│   │   ├── AddMaintenanceScreen.js
│   │   ├── MaintenanceScreen.js
│   │   ├── ReplaceTyreScreen.js
│   │   ├── AlertsScreen.js
│   │   └── ProfileScreen.js
│   │
│   ├── services/
│   │   ├── api.js                ← Axios base instance
│   │   ├── dumperService.js
│   │   ├── tyreService.js
│   │   ├── maintenanceService.js
│   │   └── alertService.js
│   │
│   └── utils/
│       └── authContext.js        ← Login/logout context
│
├── backend/
│   ├── server.js                 ← Express server
│   ├── package.json
│   ├── .env
│   │
│   ├── config/
│   │   ├── firebase.js           ← Firebase Admin init
│   │   └── serviceAccountKey.json  ← YOUR FIREBASE KEY (don't upload to GitHub)
│   │
│   ├── constants/
│   │   └── tyreThresholds.js     ← Pressure/tread thresholds
│   │
│   ├── controllers/
│   │   ├── dumperController.js
│   │   ├── tyreController.js
│   │   ├── maintenanceController.js
│   │   ├── alertController.js
│   │   └── damageController.js
│   │
│   ├── routes/
│   │   ├── dumperRoutes.js
│   │   ├── tyreRoutes.js
│   │   ├── maintenanceRoutes.js
│   │   ├── alertRoutes.js
│   │   └── damageRoutes.js
│   │
│   └── utils/
│       └── seedData.js           ← Demo data seeding script
│
└── README.md
```

---

## Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a project (or use existing: `expo-2d360`)
3. Go to **Firestore Database** → Create database
4. Go to **Project Settings** → **Service Accounts**
5. Click **Generate new private key** → Download JSON
6. Rename the file to `serviceAccountKey.json`
7. Place it in: `backend/config/serviceAccountKey.json`

**Firestore Collections Created Automatically:**
- `dumpers`
- `tyres`
- `maintenanceRecords`
- `alerts`
- `damageReports`
- `tyreReadings`
- `inspections`
- `roadConditions`
- `recommendations`

---

## Backend Setup

```powershell
# Navigate to backend folder
cd backend

# Install packages
npm install

# Start development server
npm run dev
```

**Expected output:**
```
Server is running on port 5000
```

**Test in browser:** `http://localhost:5000`

---

## Seed Demo Data

After the server is running:

```powershell
cd backend

# Seed basic dumpers, tyres, and maintenance records:
node utils/seedData.js

# Seed realistic road condition reports, defaced photos, and repeat incident routes:
node utils/seedRoadReports.js
```

**This will create:**
- 3 Dumpers: D-101, D-102, D-103
- 18 Tyres (6 per dumper, mix of Good/Warning/Critical)
- 5 Maintenance records
- 5 Alerts
- 6 Realistic Road Condition Reports across mining haul routes with defect photos, unconfirmed causes, and repeat incident tracking.

---

## React Web Dashboard

A responsive, high-fidelity **React 18 Web Dashboard** is included and hosted directly by the backend Express server:

- **Access URL:** `http://localhost:5000/dashboard` (or `http://localhost:5000`)
- **Interactive Role Switcher:**
  - 👑 **Admin Role:** Shows the 5 KPI summary cards (*Total Road Reports*, *Rough Road Locations*, *Tyres Reported Damaged*, *Pending Inspections*, *Critical Alerts*) plus the **Highest Tyre Damage by Road Location** ranking table and incident bar meters.
  - 🔧 **Maintenance Role:** Centralized **Road Alerts Page** featuring high/critical visual glowing alerts, unconfirmed vs. confirmed causes, defect photo previews, repeat route alerts, and an interactive **Review & Assign Task Modal** to update status, priority, technician, and maintenance notes.
  - 🚛 **Operator Role:** Direct road condition reporting form with all 8 mandatory fields, quick route selectors, 6 road surface conditions, 6-tyre position diagram chips, damage selector, and photo upload.
- **Real-Time Data:** Powered directly by Firestore collections without hardcoding.

---

## Mobile Setup

```powershell
cd mobile

# Install packages
npm install

# Start Expo
npx expo start
```

**Important:** In `mobile/services/api.js`, update the `BASE_URL`:
- The app automatically uses the Expo development server's host address on a
  physical device and `http://10.0.2.2:5000/api` on the Android emulator.
- Keep the phone and computer on the same Wi-Fi network. If automatic detection
  is unavailable, set the computer's current IPv4 address before starting Expo:
  ```powershell
  $env:EXPO_PUBLIC_API_URL = "http://YOUR_COMPUTER_IP:5000/api"
  npx expo start -c
  ```
- On Windows, allow Node.js through Windows Defender Firewall on private
  networks if the phone cannot reach the backend.

---

## Testing the monitoring features

- Run `cd backend; npm test` to test all seven road-condition rules and the configured-limit reading classification behavior.
- Start both services and log in, then open the dashboard. Readings and status counts are taken from Firestore; the dashboard does not fabricate sensor readings.
- Select **Road condition & tyre guidance**, choose a dumper and surface, and optionally supply its type, load category, operating environment, and intended use. A missing context is explicitly marked **More information required**. Verify the result against site and manufacturer guidance.
- Open a tyre and choose **Record Reading** or **Record Inspection**. A reading can be manual or clearly marked simulated for a demo; physical TPMS/IoT hardware is not integrated.
- Use **Report Damage** and **Add Maintenance** for physical defect reports and service history. Overdue reminders are derived from the tyre's recorded next-service date.
- API reads can be checked at `http://localhost:5000/api/dashboard` and `http://localhost:5000/api/tyres`. For write tests, use real dumper/tyre IDs and actual readings; do not use placeholder values for manufacturer limits.
- The monitoring routes persist to the existing Firestore project. New collections (`tyreReadings`, `inspections`, `roadConditions`, and `recommendations`) are created when a record is saved.

## API Documentation

### Monitoring
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/dashboard` | Tyre totals, latest readings, recorded trends, alerts, service and road history |
| GET | `/api/dashboard?dumperId=D-101` | Dashboard data scoped to one dumper |
| POST | `/api/road-conditions` | Record road and operating context and save its recommendation history |
| GET | `/api/road-conditions?dumperId=D-101` | Read recorded road-condition and recommendation history |
| POST | `/api/recommendations` | Generate and save general tyre-category guidance for supplied conditions |
| POST | `/api/tyres/:id/readings` | Record manual, demonstration, or gateway reading |
| GET | `/api/tyres/:id/readings` | Retrieve tyre reading history |
| POST | `/api/tyres/:id/inspections` | Record a manual physical inspection |
| GET | `/api/tyres/:id/inspections` | Retrieve manual inspection history |

Pressure and temperature reading classifications use only limits saved with the tyre, for example:
```text
manufacturerSpecifications.pressureLimits = {
  min: <manufacturer-approved minimum>,
  max: <manufacturer-approved maximum>,
  criticalMin: <manufacturer-approved critical minimum>,
  criticalMax: <manufacturer-approved critical maximum>
}
manufacturerSpecifications.temperatureLimits = {
  max: <manufacturer-approved maximum>,
  criticalMax: <manufacturer-approved critical maximum>
}
manufacturerSpecifications.treadLimits = {
  maxWearPercent: <manufacturer-approved maximum wear>,
  criticalWearPercent: <manufacturer-approved critical wear>
}
```
Replace the placeholders with the actual tyre/vehicle manufacturer limits and units before relying on automatic classification. No default limits are supplied. A reading without applicable configured limits is stored as **Unclassified**. Sensor readings do not identify physical defects; use the manual inspection and damage-report workflows.

### Dumpers
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/dumpers` | Get all dumpers |
| GET | `/api/dumpers/:id` | Get single dumper |
| POST | `/api/dumpers` | Create dumper |
| PUT | `/api/dumpers/:id` | Update dumper |
| DELETE | `/api/dumpers/:id` | Delete dumper |

### Tyres
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/tyres` | Get all tyres |
| GET | `/api/tyres/:id` | Get single tyre |
| POST | `/api/tyres` | Add tyre |
| PUT | `/api/tyres/:id` | Update tyre |
| PUT | `/api/tyres/:id/pressure` | Record pressure using configured manufacturer limits; creates an alert if out of limits |

### Maintenance
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/maintenance` | Get all records |
| POST | `/api/maintenance` | Add record |
| PUT | `/api/maintenance/:id` | Update record |

### Alerts
| Method | URL | Description |
|--------|-----|-------------|
| GET | `/api/alerts` | Get all alerts |
| PUT | `/api/alerts/:id/read` | Mark as read |
| PUT | `/api/alerts/:id/resolve` | Resolve alert |

### Damage Reports
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/damage-reports` | Submit damage report |
| GET | `/api/damage-reports` | Get all reports |

### Road Condition & Tyre Damage Reports
| Method | URL | Description |
|--------|-----|-------------|
| POST | `/api/road-reports` | Submit road condition & tyre damage report with photos; creates instant maintenance alert & updates tyre state |
| GET | `/api/road-reports` | Get all road reports (supports query filters `dumperId`, `status`, `priority`, `routeLocation`) |
| GET | `/api/road-reports/stats/summary` | Get aggregated dashboard metrics (total reports, rough locations, damaged tyres, pending, critical, route rankings) |
| GET | `/api/road-reports/:id` | Get details of a single road report |
| PUT / PATCH | `/api/road-reports/:id` | Update maintenance status (`Pending`, `In Progress`, `Completed`), priority, technician, notes, confirmed causes |

---

## API Response Format

**Success:**
```json
{
  "success": true,
  "message": "Tyre updated successfully",
  "data": {}
}
```

**Error:**
```json
{
  "success": false,
  "message": "Tyre not found"
}
```

---

## Postman Testing

Import and test these requests in Postman:

1. **GET all dumpers**
   - `GET http://localhost:5000/api/dumpers`

2. **GET all tyres**
   - `GET http://localhost:5000/api/tyres`

3. **Create a dumper**
   - `POST http://localhost:5000/api/dumpers`
   - Body: `{"dumperId":"D-104","registration":"TN-01-ZZ-0001","model":"HD785","location":"Site D"}`

4. **Update tyre pressure (triggers auto-alert)**
   - `PUT http://localhost:5000/api/tyres/T-004/pressure`
   - Body: `{"pressure": 65}`

5. **Get all alerts**
   - `GET http://localhost:5000/api/alerts`

6. **Resolve an alert**
   - `PUT http://localhost:5000/api/alerts/ALERT_ID/resolve`

7. **Add maintenance record**
   - `POST http://localhost:5000/api/maintenance`
   - Body: `{"tyreId":"T-004","serviceType":"Pressure Adjustment","technician":"Arun","cost":500}`

---

## Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@tyrex.com | admin123 |
| Operator | operator@tyrex.com | op123 |
| Maintenance | maintenance@tyrex.com | maint123 |

---

## Demo Scenario (Hackathon Presentation)

### Workflow A: Classic Tyre Health & Pressure Alert
1. ▶ **Login as Operator** (`operator@tyrex.com / op123`)
2. ▶ **Home Screen** — shows tyre stats for D-101 (4 Good, 1 Warning, 1 Critical)
3. ▶ **Tap Dumpers tab** — see D-101, D-102, D-103
4. ▶ **Tap D-101** — see visual tyre layout with color-coded status
5. ▶ **Tap T-004 (Critical)** — see full tyre details
6. ▶ **Tap "Update Pressure"** — enter `65` PSI
7. ▶ App shows: **Status = CRITICAL**, reason = "Low tyre pressure"
8. ▶ Alert is automatically created in Firebase
9. ▶ **Tap Alerts tab** — see the new Critical alert
10. ▶ **Tap "View Tyre"** — navigate to tyre details
11. ▶ **Tap "Add Maintenance"** — fill form, save record
12. ▶ **Go back to Alerts** — tap **Resolve** on the alert
13. ▶ Alert moves to "Resolved" tab — demo complete ✅

### Workflow B: Road Condition-Based Tyre Maintenance & Alerts
1. ▶ **Operator – Road Condition Reporting:**
   - In Mobile App or Web Dashboard (`/dashboard`), tap **"Report Road Hazard"** / Operator Tab.
   - Select Dumper: **D-101**
   - Route Location: **Haul Road Segment B - Quarry North**
   - Road Condition: **Potholes** (or Rocky, Muddy, Uneven, Rough, Good)
   - Tyre Position: **Rear Left Outer (RLO)**
   - Damage Observed: **Sidewall Cut / Deep Impact**
   - Pressure: **68 PSI** (Critical Low), Condition: **Critical**
   - Photo: Pick or capture photo of damaged tyre/road (or use instant test preset photo)
   - Tap **"Submit Road Condition Report"**
2. ▶ **Instant Alert Generation:**
   - Report is saved immediately to Firestore `roadReports` and an urgent alert is created in `alerts`.
   - The affected tyre's status in `tyres` collection is updated.
3. ▶ **Maintenance Team – Road Alerts Page:**
   - Open **Road Alerts Page** in mobile app or switch to Maintenance role on Web Dashboard.
   - Notice the high-priority visual glow card for **D-101** at **Haul Road Segment B**.
   - Review reported condition, uploaded photo, and system attribution: *"Possible Cause (Unconfirmed): Impact rupture from sharp pothole edge / rim pinch"*.
   - If the route has $\ge 2$ reports, see the amber banner: **"⚠️ Repeat Route Alert: Road Inspection & Grading Recommended!"**
4. ▶ **Maintenance Task Assignment & Resolution:**
   - Tap **"Review & Assign Task"**.
   - Change Status to **"In Progress"**, assign Technician (e.g., *Deva*), Task: *Tyre Inspection & Rim Check*.
   - Add service notes and confirm damage cause.
   - Save updates — live data updates across mobile app and web dashboard!
5. ▶ **Admin Road Condition Dashboard:**
   - Switch to **Admin Role** on web dashboard or view Home Screen on mobile.
   - Inspect the 5 live summary cards:
     - Total Road Reports
     - Rough Road Locations
     - Tyres Reported Damaged
     - Pending Inspections
     - Critical Alerts
   - Review the **Highest Tyre Damage by Road Location** ranking table and bar meters to prioritize road maintenance and grader dispatch!

---

## Pressure Status Logic

```
Recommended Pressure = 100 PSI

90 – 100+ PSI  →  GOOD
75 – 89 PSI    →  WARNING
Below 75 PSI   →  CRITICAL
```

## Tread Status Logic

```
70 – 100%  →  GOOD
50 – 69%   →  WARNING
Below 50%  →  CRITICAL
```

*All thresholds are configurable in:*
- `backend/constants/tyreThresholds.js`
- `mobile/constants/tyreThresholds.js`

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `Cannot find module firebase-admin` | Run `npm install` inside `backend/` |
| `Network Error` on mobile | Check that backend is running and IP in `api.js` is correct |
| `serviceAccountKey.json not found` | Place the Firebase key file in `backend/config/` |
| Expo not scanning QR | Make sure phone and computer are on the same WiFi |
| `expo-router` error | The `main` in `package.json` is now set to `App.js` — this is correct |
| Data not showing | Run `node utils/seedData.js` in the backend folder |

---

## Android Testing

1. Install **Expo Go** app on your Android phone
2. Run `npx expo start` in the `mobile/` folder
3. Scan the QR code shown in the terminal with Expo Go
4. The app will load on your device

---

## GitHub Instructions

```bash
# Initialize git (from project root)
git init
git add .
git commit -m "Initial commit: TYREX Dumper Tyre Maintenance App"

# Create a new repo on GitHub, then:
git remote add origin https://github.com/YOUR_USERNAME/tyrex-app.git
git push -u origin main
```

> ⚠️ IMPORTANT: `serviceAccountKey.json` is in `.gitignore` and will NOT be uploaded. Keep it safe.

---

## Future Scope

- Push notifications via Expo Notifications
- GPS tracking of dumper locations
- Photo capture for damage reports
- Offline mode with local SQLite sync
- Tyre lifecycle analytics and prediction
- QR code scanning to identify tyres

---

## Team / Credits

**Project:** TYREX — Dumper Tyre Maintenance System  
**Category:** Mining/Construction IoT & Safety  
**Built With:** React Native, Expo, Node.js, Firebase Firestore
