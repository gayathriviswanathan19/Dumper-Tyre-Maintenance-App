// backend/public/dashboard.js
// Interactive React 18 Application for Dumper Tyre Maintenance & Road Alerts

const { useState, useEffect, useCallback, useMemo } = React;

const API_BASE = '/api';

// Supported road conditions
const ROAD_CONDITIONS = [
  { id: 'Good', label: 'Good', icon: '🟢', desc: 'Smooth & paved' },
  { id: 'Rough', label: 'Rough', icon: '🪨', desc: 'Corrugated / uneven' },
  { id: 'Potholes', label: 'Potholes', icon: '🕳️', desc: 'Cratered impact hits' },
  { id: 'Rocky', label: 'Rocky', icon: '⛰️', desc: 'Sharp blast stones' },
  { id: 'Muddy', label: 'Muddy', icon: '💧', desc: 'Deep soft ruts' },
  { id: 'Uneven', label: 'Uneven', icon: '⚠️', desc: 'Severe camber / tilt' },
];

const TYRE_POSITIONS = [
  { id: 'Front Left', short: 'FL' },
  { id: 'Front Right', short: 'FR' },
  { id: 'Middle Left', short: 'ML' },
  { id: 'Middle Right', short: 'MR' },
  { id: 'Rear Left', short: 'RL' },
  { id: 'Rear Right', short: 'RR' },
];

const DAMAGE_TYPES = [
  'None',
  'Cut',
  'Puncture',
  'Bulge',
  'Tread Separation',
  'Sidewall Crack',
  'Chipping / Gouging',
];

const QUICK_ROUTES = [
  'Main Haul Road Sector 4',
  'Quarry Pit Route B',
  'Crusher Access Incline',
  'North Overburden Ramp',
  'South Dump Line 1',
];

const SAMPLE_PHOTOS = {
  pothole: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect width="400" height="240" fill="%231e293b"/><ellipse cx="180" cy="150" rx="90" ry="36" fill="%230f172a"/><circle cx="280" cy="90" r="50" fill="%23334155" stroke="%23f97316" stroke-width="6"/><line x1="270" y1="50" x2="260" y2="80" stroke="%23ef4444" stroke-width="5"/><text x="20" y="30" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">POTHOLE IMPACT CRATER</text><text x="20" y="50" fill="%2394a3b8" font-family="sans-serif" font-size="11">Tyre pinch cut observed at rim bead</text></svg>',
  rock: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect width="400" height="240" fill="%231e293b"/><polygon points="40,190 90,110 160,200" fill="%23475569"/><polygon points="140,200 200,90 280,210" fill="%2364748b"/><circle cx="150" cy="80" r="45" fill="%230f172a" stroke="%23eab308" stroke-width="6"/><text x="20" y="30" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">SHARP BLAST ROCK TERRAIN</text><text x="20" y="50" fill="%2394a3b8" font-family="sans-serif" font-size="11">Tread lug cutting and puncture hazard</text></svg>',
  mud: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="400" height="240" viewBox="0 0 400 240"><rect width="400" height="240" fill="%231e293b"/><path d="M0 140 Q100 90 200 160 T400 130 L400 240 L0 240 Z" fill="%23422006"/><circle cx="200" cy="120" r="55" fill="%231c1917" stroke="%23ca8a04" stroke-width="6"/><text x="20" y="30" fill="%23f8fafc" font-family="sans-serif" font-size="14" font-weight="bold">DEEP MUD RUTS & LATERAL SLIP</text><text x="20" y="50" fill="%2394a3b8" font-family="sans-serif" font-size="11">Submerged ruts with heavy wheel spin</text></svg>',
};

function App() {
  const [role, setRole] = useState('Admin'); // Admin, Operator, Maintenance
  const [activeTab, setActiveTab] = useState('admin'); // admin, alerts, report, fleet
  const [loading, setLoading] = useState(true);

  // Data State
  const [dumpers, setDumpers] = useState([]);
  const [roadReports, setRoadReports] = useState([]);
  const [summary, setSummary] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [tyres, setTyres] = useState([]);

  // Maintenance Action Modal
  const [activeModalReport, setActiveModalReport] = useState(null);
  const [modalStatus, setModalStatus] = useState('Pending');
  const [modalPriority, setModalPriority] = useState('High');
  const [modalTech, setModalTech] = useState('Arun Singh');
  const [modalTask, setModalTask] = useState('Visual Inspection');
  const [modalNotes, setModalNotes] = useState('');
  const [modalConfirmedCause, setModalConfirmedCause] = useState('');
  const [modalRoadInspection, setModalRoadInspection] = useState(false);
  const [savingAction, setSavingAction] = useState(false);

  // Photo viewer modal
  const [photoViewerUrl, setPhotoViewerUrl] = useState(null);

  // Operator Report Form State
  const [formDumperId, setFormDumperId] = useState('D-101');
  const [formRoadLocation, setFormRoadLocation] = useState('Main Haul Road Sector 4');
  const [formRoadCondition, setFormRoadCondition] = useState('Potholes');
  const [formTyrePosition, setFormTyrePosition] = useState('Front Left');
  const [formDamage, setFormDamage] = useState('Cut');
  const [formPressure, setFormPressure] = useState('85');
  const [formCondition, setFormCondition] = useState('Warning');
  const [formPhoto, setFormPhoto] = useState(SAMPLE_PHOTOS.pothole);
  const [formNotes, setFormNotes] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(null);

  // Alert Filters
  const [filterPriority, setFilterPriority] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Fetch all data
  const fetchData = useCallback(async () => {
    try {
      const [dumpersRes, reportsRes, summaryRes, alertsRes, tyresRes] = await Promise.all([
        fetch(`${API_BASE}/dumpers`).then(r => r.json()),
        fetch(`${API_BASE}/road-reports`).then(r => r.json()),
        fetch(`${API_BASE}/road-reports/stats/summary`).then(r => r.json()),
        fetch(`${API_BASE}/alerts`).then(r => r.json()),
        fetch(`${API_BASE}/tyres`).then(r => r.json()),
      ]);

      if (dumpersRes.data) setDumpers(dumpersRes.data);
      if (reportsRes.data) setRoadReports(reportsRes.data);
      if (summaryRes.data) setSummary(summaryRes.data);
      if (alertsRes.data) setAlerts(alertsRes.data);
      if (tyresRes.data) setTyres(tyresRes.data);
    } catch (e) {
      console.error('Error fetching dashboard data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 15000); // live polling every 15s
    return () => clearInterval(interval);
  }, [fetchData]);

  // Adjust active tab when role changes
  const handleRoleChange = (newRole) => {
    setRole(newRole);
    if (newRole === 'Operator') setActiveTab('report');
    else if (newRole === 'Maintenance') setActiveTab('alerts');
    else setActiveTab('admin');
  };

  // Submit Operator Road Report
  const handleSubmitReport = async (e) => {
    if (e) e.preventDefault();
    if (!formDumperId || !formRoadLocation.trim() || !formRoadCondition) {
      alert('Please fill in Dumper ID, Road Location, and Road Condition.');
      return;
    }

    setSubmittingReport(true);
    setSubmitSuccess(null);
    try {
      const payload = {
        dumperId: formDumperId,
        roadLocation: formRoadLocation.trim(),
        roadCondition: formRoadCondition,
        tyrePosition: formTyrePosition,
        tyreDamageObserved: formDamage,
        tyrePressure: formPressure ? parseFloat(formPressure) : null,
        tyreCondition: formCondition,
        photoUrl: formPhoto,
        reportedAt: new Date().toISOString(),
        operatorName: role === 'Operator' ? 'Ravi Kumar (Operator)' : 'Operator',
        additionalNotes: formNotes,
      };

      const res = await fetch(`${API_BASE}/road-reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Submission failed');

      setSubmitSuccess(data.data);
      await fetchData(); // refresh stats immediately
    } catch (err) {
      alert('Failed to submit report: ' + err.message);
    } finally {
      setSubmittingReport(false);
    }
  };

  // Open Edit Action Modal
  const openActionModal = (report) => {
    setActiveModalReport(report);
    setModalStatus(report.maintenanceStatus || 'Pending');
    setModalPriority(report.priority || 'High');
    setModalTech(report.assignedTechnician || 'Arun Singh');
    setModalTask(report.assignedTask || 'Visual Inspection');
    setModalNotes(report.serviceNotes || '');
    setModalConfirmedCause(report.confirmedDamageCause || '');
    setModalRoadInspection(Boolean(report.recommendRoadInspection));
  };

  // Save Edit Action Modal
  const handleSaveAction = async () => {
    if (!activeModalReport) return;
    setSavingAction(true);
    try {
      const payload = {
        maintenanceStatus: modalStatus,
        priority: modalPriority,
        assignedTechnician: modalTech,
        assignedTask: modalTask,
        serviceNotes: modalNotes,
        confirmedDamageCause: modalConfirmedCause,
        isConfirmedByMaintenance: Boolean(modalConfirmedCause && modalConfirmedCause.trim()),
        roadInspectionRecommended: modalRoadInspection,
      };

      const res = await fetch(`${API_BASE}/road-reports/${activeModalReport.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Update failed');

      setActiveModalReport(null);
      await fetchData();
    } catch (err) {
      alert('Failed to update report: ' + err.message);
    } finally {
      setSavingAction(false);
    }
  };

  // Filtered reports for Alerts page
  const filteredReports = useMemo(() => {
    return roadReports.filter(r => {
      if (filterPriority !== 'All' && r.priority !== filterPriority) return false;
      if (filterStatus !== 'All' && r.maintenanceStatus !== filterStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const m1 = (r.dumperId || '').toLowerCase().includes(q);
        const m2 = (r.roadLocation || '').toLowerCase().includes(q);
        const m3 = (r.roadCondition || '').toLowerCase().includes(q);
        if (!m1 && !m2 && !m3) return false;
      }
      return true;
    });
  }, [roadReports, filterPriority, filterStatus, searchQuery]);

  const criticalPendingCount = roadReports.filter(
    r => r.priority === 'Critical' && r.maintenanceStatus !== 'Completed'
  ).length;

  if (loading) {
    return (
      <div className="initial-loader">
        <div className="spinner"></div>
        <p>Connecting to Firebase Firestore & Loading Live Telemetry...</p>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Top Navbar */}
      <nav className="navbar">
        <div className="nav-brand">
          <div className="brand-logo">🚛</div>
          <div className="brand-text">
            <h1>TYREX Mining <span>Dashboard</span> <span className="brand-badge">Live Firebase</span></h1>
            <p className="brand-sub">Road Condition Monitoring, Tyre Damage Alerts & Fleet Maintenance</p>
          </div>
        </div>

        <div className="nav-controls">
          <div className="role-switcher">
            <span style={{ fontSize: '11px', color: 'var(--text-muted)', paddingLeft: '8px', fontWeight: 800 }}>ROLE:</span>
            <button
              className={`role-btn ${role === 'Admin' ? 'active' : ''}`}
              onClick={() => handleRoleChange('Admin')}
            >
              👑 Admin
            </button>
            <button
              className={`role-btn ${role === 'Maintenance' ? 'active' : ''}`}
              onClick={() => handleRoleChange('Maintenance')}
            >
              🔧 Maintenance
            </button>
            <button
              className={`role-btn ${role === 'Operator' ? 'active' : ''}`}
              onClick={() => handleRoleChange('Operator')}
            >
              👷 Operator
            </button>
          </div>

          <div className="system-status-indicator">
            <div className="status-dot"></div>
            <span>Connected</span>
          </div>
        </div>
      </nav>

      {/* Main Tabs Navigation */}
      <div className="tabs-navigation">
        <button
          className={`nav-tab ${activeTab === 'admin' ? 'active' : ''}`}
          onClick={() => setActiveTab('admin')}
        >
          📊 Admin Dashboard
        </button>
        <button
          className={`nav-tab ${activeTab === 'alerts' ? 'active' : ''}`}
          onClick={() => setActiveTab('alerts')}
        >
          🔔 Maintenance Road Alerts
          {criticalPendingCount > 0 && <span className="tab-counter">{criticalPendingCount}</span>}
        </button>
        <button
          className={`nav-tab ${activeTab === 'report' ? 'active' : ''}`}
          onClick={() => setActiveTab('report')}
        >
          🚨 Operator Road Reporting
        </button>
        <button
          className={`nav-tab ${activeTab === 'fleet' ? 'active' : ''}`}
          onClick={() => setActiveTab('fleet')}
        >
          🛞 Fleet Tyre Health
        </button>
      </div>

      {/* Main Container */}
      <main className="main-content">
        {/* Urgent Critical Alert Banner */}
        {criticalPendingCount > 0 && (
          <div className="urgent-banner">
            <div className="urgent-banner-content">
              <div className="urgent-icon">🚨</div>
              <div>
                <div className="urgent-title">
                  {criticalPendingCount} CRITICAL ROAD ALERT{criticalPendingCount > 1 ? 'S' : ''} REQUIRE IMMEDIATE INSPECTION
                </div>
                <div className="urgent-desc">
                  Severe pothole strikes or structural tyre damage reported. Urgent vehicle inspection advised.
                </div>
              </div>
            </div>
            <button className="urgent-action-btn" onClick={() => setActiveTab('alerts')}>
              Inspect Critical Alerts →
            </button>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 1: ADMIN DASHBOARD */}
        {/* ============================================================ */}
        {activeTab === 'admin' && (
          <div>
            {/* 5 Prompt Summary Cards */}
            <div className="kpi-grid">
              <div className="kpi-card">
                <div className="kpi-header">
                  <span className="kpi-title">Total Road Reports</span>
                  <span className="kpi-icon">📝</span>
                </div>
                <div className="kpi-value">{summary?.totalRoadReports ?? roadReports.length}</div>
                <div className="kpi-footer">Total submitted operator logs</div>
              </div>

              <div className="kpi-card warning">
                <div className="kpi-header">
                  <span className="kpi-title">Rough Road Locations</span>
                  <span className="kpi-icon">🪨</span>
                </div>
                <div className="kpi-value">{summary?.roughRoadLocations ?? 0}</div>
                <div className="kpi-footer">Potholes, rocky & uneven routes</div>
              </div>

              <div className="kpi-card pink">
                <div className="kpi-header">
                  <span className="kpi-title">Tyres Reported Damaged</span>
                  <span className="kpi-icon">⚠️</span>
                </div>
                <div className="kpi-value">{summary?.tyresReportedDamaged ?? 0}</div>
                <div className="kpi-footer">Cuts, punctures, bulges & cracks</div>
              </div>

              <div className="kpi-card info">
                <div className="kpi-header">
                  <span className="kpi-title">Pending Inspections</span>
                  <span className="kpi-icon">⏳</span>
                </div>
                <div className="kpi-value">{summary?.pendingInspections ?? 0}</div>
                <div className="kpi-footer">Awaiting maintenance completion</div>
              </div>

              <div className="kpi-card critical">
                <div className="kpi-header">
                  <span className="kpi-title">Critical Alerts</span>
                  <span className="kpi-icon">🔴</span>
                </div>
                <div className="kpi-value">{summary?.criticalAlerts ?? 0}</div>
                <div className="kpi-footer">Immediate hold / urgent repair</div>
              </div>
            </div>

            {/* Dashboard 2-Column Section */}
            <div className="dashboard-grid">
              {/* Left Column: Highest Tyre Damage by Road Location Table & Chart */}
              <div className="content-card">
                <div className="card-title-row">
                  <div>
                    <h2 className="card-title">📍 Highest Tyre Damage by Road Location</h2>
                    <p className="card-subtitle">Tracking route incident frequency & road inspection recommendations</p>
                  </div>
                  <button
                    className="role-btn active"
                    onClick={() => setActiveTab('alerts')}
                    style={{ fontSize: '11px' }}
                  >
                    View All Alerts →
                  </button>
                </div>

                <table className="rankings-table">
                  <thead>
                    <tr>
                      <th>Rank & Route Location</th>
                      <th>Damage Intensity Meter</th>
                      <th>Conditions Observed</th>
                      <th>Recommended Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(summary?.locationsWithHighestDamage || []).length === 0 ? (
                      <tr><td colSpan="4" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No location damage data recorded yet.</td></tr>
                    ) : (
                      (summary?.locationsWithHighestDamage || []).slice(0, 5).map((loc, idx) => {
                        const maxDamage = Math.max(...(summary?.locationsWithHighestDamage || []).map(l => l.damagedTyres || 1), 1);
                        const pct = Math.min(100, Math.max(15, (loc.damagedTyres / maxDamage) * 100));
                        return (
                          <tr key={loc.location}>
                            <td>
                              <div className="route-cell">
                                <span><strong style={{ color: 'var(--primary)' }}>#{idx + 1}</strong> {loc.location}</span>
                                {loc.recommendedRoadInspection && (
                                  <span className="route-repeat-tag">
                                    ⚠️ Multiple Reports ({loc.totalReports}) — Road Inspection Recommended!
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="meter-cell">
                              <div className="damage-bar-wrap">
                                <div
                                  className={`damage-bar-fill ${loc.damagedTyres >= 2 ? 'critical' : loc.damagedTyres === 1 ? 'warning' : 'good'}`}
                                  style={{ width: `${pct}%` }}
                                ></div>
                              </div>
                              <span className="bar-stat-text">{loc.damagedTyres} tyre damages · {loc.totalReports} reports</span>
                            </td>
                            <td>
                              <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                {(loc.conditions || []).map(c => (
                                  <span key={c} className="brand-badge" style={{ fontSize: '9px', padding: '1px 6px' }}>{c}</span>
                                ))}
                              </div>
                            </td>
                            <td>
                              <span style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                color: loc.damagedTyres >= 2 ? 'var(--critical)' : 'var(--text-secondary)'
                              }}>
                                {loc.recommendedAction}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Right Column: Road Surface Condition Breakdown & Quick Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div className="content-card">
                  <h3 className="card-title">📈 Road Surface Breakdown</h3>
                  <p className="card-subtitle">Distribution of reported terrain conditions</p>

                  <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {Object.entries(summary?.conditionCounts || {
                      Potholes: 2, Rocky: 2, Muddy: 1, Uneven: 1, Rough: 0, Good: 0
                    }).map(([cond, count]) => {
                      const total = summary?.totalRoadReports || roadReports.length || 1;
                      const pct = Math.round((count / total) * 100);
                      return (
                        <div key={cond}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                            <span style={{ fontWeight: 700 }}>{cond}</span>
                            <span style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>{count} ({pct}%)</span>
                          </div>
                          <div style={{ height: '6px', background: 'var(--bg-surface-elevated)', borderRadius: '3px', overflow: 'hidden' }}>
                            <div style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: cond === 'Potholes' ? 'var(--critical)' :
                                          cond === 'Rocky' ? 'var(--warning)' :
                                          cond === 'Muddy' ? '#EAB308' :
                                          cond === 'Good' ? 'var(--good)' : 'var(--info)'
                            }}></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Quick Action Shortcuts */}
                <div className="content-card">
                  <h3 className="card-title">⚡ Quick Portals</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
                    <button
                      className="submit-btn"
                      style={{ padding: '12px' }}
                      onClick={() => setActiveTab('report')}
                    >
                      🚨 Operator: Submit New Road Condition Report
                    </button>
                    <button
                      className="urgent-action-btn"
                      style={{ background: '#0284C7', padding: '12px', textAlign: 'center' }}
                      onClick={() => setActiveTab('alerts')}
                    >
                      🔔 Maintenance: View All Road Alerts & Assign Tasks
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: MAINTENANCE TEAM - ROAD ALERTS PAGE */}
        {/* ============================================================ */}
        {activeTab === 'alerts' && (
          <div>
            {/* Filter Bar */}
            <div className="filter-bar">
              <div className="filter-group">
                <span className="filter-label">Priority:</span>
                {['All', 'Critical', 'High', 'Medium', 'Low'].map(p => (
                  <button
                    key={p}
                    className={`filter-pill ${filterPriority === p ? 'active' : ''}`}
                    onClick={() => setFilterPriority(p)}
                  >
                    {p === 'Critical' ? '🔴 Critical' :
                     p === 'High' ? '⚠️ High' :
                     p === 'Medium' ? '🟡 Medium' :
                     p === 'Low' ? '🟢 Low' : p}
                  </button>
                ))}
              </div>

              <div className="filter-group">
                <span className="filter-label">Status:</span>
                {['All', 'Pending', 'In Progress', 'Completed'].map(s => (
                  <button
                    key={s}
                    className={`filter-pill ${filterStatus === s ? 'active' : ''}`}
                    onClick={() => setFilterStatus(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div style={{ flex: '1', minWidth: '220px', maxWidth: '300px' }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ padding: '8px 12px', fontSize: '13px' }}
                  placeholder="Search dumper, route..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                />
              </div>
            </div>

            {/* Road Alerts Feed */}
            <div className="alerts-list">
              {filteredReports.length === 0 ? (
                <div className="content-card" style={{ textAlign: 'center', padding: '40px' }}>
                  <div style={{ fontSize: '40px', marginBottom: '10px' }}>🛡️</div>
                  <h3>No Road Alerts Match Current Filters</h3>
                  <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginTop: '4px' }}>
                    Try clearing search query or changing priority / status filters.
                  </p>
                </div>
              ) : (
                filteredReports.map(report => {
                  const isCritical = report.priority === 'Critical';
                  const isHigh = report.priority === 'High';
                  const isCompleted = report.maintenanceStatus === 'Completed';
                  const isInProgress = report.maintenanceStatus === 'In Progress';

                  return (
                    <div
                      key={report.id}
                      className={`alert-card ${isCritical ? 'critical' : isHigh ? 'high' : ''}`}
                    >
                      {/* Alert Header */}
                      <div className="alert-header">
                        <div className="alert-dumper-info">
                          <span className="alert-dumper-badge">🚛 {report.dumperId}</span>
                          <div>
                            <div className="alert-route">📍 {report.roadLocation}</div>
                            <div className="alert-meta">
                              Reported by {report.operatorName || 'Operator'} · {new Date(report.reportedAt || report.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span className={`badge badge-${(report.priority || 'Low').toLowerCase()}`}>
                            {report.priority}
                          </span>
                          <span className={`badge-status ${isCompleted ? 'badge-completed' : isInProgress ? 'badge-progress' : 'badge-pending'}`}>
                            {report.maintenanceStatus}
                          </span>
                        </div>
                      </div>

                      {/* Repeat Route Warning Banner */}
                      {report.recommendRoadInspection && (
                        <div className="repeat-route-alert" style={{ marginBottom: '14px' }}>
                          <span>⚠️</span>
                          <span>
                            <strong>Repeat Incident Route:</strong> Multiple tyre damage reports ({report.routeIncidentCount || 2}+) on this route! Road surface grading & safety inspection recommended.
                          </span>
                        </div>
                      )}

                      {/* Alert Body Grid */}
                      <div className="alert-body-grid">
                        <div className="alert-info-blocks">
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px' }}>
                            <div className="info-block">
                              <div className="info-block-label">Reported Surface</div>
                              <div className="info-block-val" style={{ fontWeight: 800 }}>{report.roadCondition}</div>
                            </div>
                            <div className="info-block">
                              <div className="info-block-label">Affected Tyre</div>
                              <div className="info-block-val" style={{ fontWeight: 800 }}>{report.tyrePosition}</div>
                            </div>
                            <div className="info-block">
                              <div className="info-block-label">Damage Observed</div>
                              <div className="info-block-val" style={{
                                fontWeight: 800,
                                color: report.tyreDamageObserved !== 'None' ? 'var(--critical)' : 'var(--text-main)'
                              }}>
                                {report.tyreDamageObserved || 'None'}
                              </div>
                            </div>
                          </div>

                          {/* Possible Cause of Tyre Damage */}
                          <div className={`info-block ${report.isConfirmedByMaintenance ? 'confirmed-cause-block' : 'possible-cause-block'}`}>
                            <div className={report.isConfirmedByMaintenance ? 'confirmed-cause-label' : 'possible-cause-label'}>
                              {report.isConfirmedByMaintenance ? '✅ CONFIRMED DAMAGE CAUSE (BY MAINTENANCE):' : '🔍 POSSIBLE CAUSE OF TYRE DAMAGE (REPORTED / UNCONFIRMED):'}
                            </div>
                            <div className="info-block-val">
                              {report.isConfirmedByMaintenance ? report.confirmedDamageCause : report.possibleCause}
                            </div>
                            {!report.isConfirmedByMaintenance && (
                              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px', fontStyle: 'italic' }}>
                                * Treated as preliminary reported cause until confirmed by maintenance inspection.
                              </div>
                            )}
                          </div>

                          {/* Service Notes & Assigned Tech */}
                          {report.serviceNotes && (
                            <div className="info-block" style={{ borderLeft: '3px solid var(--info)' }}>
                              <div className="info-block-label" style={{ color: 'var(--info)' }}>
                                👨‍🔧 Maintenance Service Notes:
                              </div>
                              <div className="info-block-val">{report.serviceNotes}</div>
                              {report.assignedTechnician && (
                                <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>
                                  Assigned to: <strong>{report.assignedTechnician}</strong> ({report.assignedTask || 'Inspection'})
                                </div>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Photo Side */}
                        <div>
                          {report.photoUrl ? (
                            <div className="alert-photo-side" onClick={() => setPhotoViewerUrl(report.photoUrl)}>
                              <img src={report.photoUrl} alt="Inspection Photo" />
                              <div className="photo-zoom-hint">🔍 Tap to Zoom</div>
                            </div>
                          ) : (
                            <div style={{
                              height: '140px',
                              background: 'var(--bg-surface-elevated)',
                              borderRadius: 'var(--radius-md)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: 'var(--text-muted)',
                              fontSize: '12px',
                              border: '1px dashed var(--border-color)'
                            }}>
                              No photo attached
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Footer Actions */}
                      <div className="alert-footer-actions">
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          Pressure: <strong>{report.tyrePressure ? `${report.tyrePressure} PSI` : 'Not recorded'}</strong> · Tyre Condition: <strong>{report.tyreCondition || 'Good'}</strong>
                        </div>

                        <button
                          className={`btn-assign ${isCritical ? 'critical' : ''}`}
                          onClick={() => openActionModal(report)}
                        >
                          {isCompleted ? 'Review / Edit Record' : 'Assign Task & Update Status →'}
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: OPERATOR - ROAD CONDITION REPORTING */}
        {/* ============================================================ */}
        {activeTab === 'report' && (
          <div className="form-card">
            <div className="content-card">
              <div style={{ marginBottom: '20px' }}>
                <span className="brand-badge" style={{ marginBottom: '6px', display: 'inline-block' }}>
                  OPERATOR MOBILE & DESKTOP PORTAL
                </span>
                <h2 className="card-title" style={{ fontSize: '22px' }}>🚨 Road Condition & Tyre Damage Report</h2>
                <p className="card-subtitle">
                  Report hazardous road surfaces, pothole impacts, and tyre damage directly to the maintenance team.
                </p>
              </div>

              {submitSuccess && (
                <div style={{
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid var(--good)',
                  borderRadius: 'var(--radius-md)',
                  padding: '16px',
                  marginBottom: '20px'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--good)', fontWeight: 800 }}>
                    <span>✅</span>
                    <span>Road Report Successfully Saved to Firebase Firestore!</span>
                  </div>
                  <div style={{ fontSize: '13px', marginTop: '6px', color: 'var(--text-main)' }}>
                    Report ID: <code style={{ fontFamily: 'var(--font-mono)' }}>{submitSuccess.id}</code> · Priority: <strong>{submitSuccess.priority}</strong>
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--warning)', marginTop: '4px' }}>
                    🔔 Instant alert has been posted to the Maintenance Team dashboard.
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmitReport}>
                {/* 1. Dumper ID */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">1. Dumper ID</label>
                  <select
                    className="form-select"
                    value={formDumperId}
                    onChange={e => setFormDumperId(e.target.value)}
                  >
                    {(dumpers.length > 0 ? dumpers : [{ id: 'D-101' }, { id: 'D-102' }, { id: 'D-103' }]).map(d => {
                      const id = d.id || d.dumperId;
                      return <option key={id} value={id}>🚛 Dumper {id} ({d.model || 'HD785'})</option>;
                    })}
                  </select>
                </div>

                {/* 2. Road location or route name */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">2. Road Location or Route Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Main Haul Road Sector 4, Quarry Access..."
                    value={formRoadLocation}
                    onChange={e => setFormRoadLocation(e.target.value)}
                    required
                  />
                  <div className="route-chips">
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', alignSelf: 'center' }}>QUICK SELECT:</span>
                    {QUICK_ROUTES.map(route => (
                      <button
                        key={route}
                        type="button"
                        className="route-chip"
                        onClick={() => setFormRoadLocation(route)}
                      >
                        📍 {route}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Road condition */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">3. Road Condition</label>
                  <div className="condition-selector">
                    {ROAD_CONDITIONS.map(cond => (
                      <div
                        key={cond.id}
                        className={`condition-card ${formRoadCondition === cond.id ? 'selected' : ''}`}
                        onClick={() => setFormRoadCondition(cond.id)}
                      >
                        <div className="icon">{cond.icon}</div>
                        <div className="label">{cond.label}</div>
                        <div className="sub">{cond.desc}</div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Tyre Position Affected */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">4. Tyre Position Affected</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '8px' }}>
                    {TYRE_POSITIONS.map(pos => (
                      <button
                        key={pos.id}
                        type="button"
                        className={`filter-pill ${formTyrePosition === pos.id ? 'active' : ''}`}
                        style={{ textAlign: 'center', padding: '10px 4px' }}
                        onClick={() => setFormTyrePosition(pos.id)}
                      >
                        <strong>{pos.short}</strong>
                        <div style={{ fontSize: '9px' }}>{pos.id}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 5. Tyre Damage Observed */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">5. Tyre Damage Observed</label>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    {DAMAGE_TYPES.map(dmg => (
                      <button
                        key={dmg}
                        type="button"
                        className={`filter-pill ${formDamage === dmg ? 'active' : ''}`}
                        style={{
                          borderColor: formDamage === dmg && dmg !== 'None' ? 'var(--critical)' : '',
                          background: formDamage === dmg && dmg !== 'None' ? 'var(--critical)' : '',
                          color: formDamage === dmg && dmg !== 'None' ? '#fff' : ''
                        }}
                        onClick={() => setFormDamage(dmg)}
                      >
                        {dmg === 'None' ? '🛡️ None' : `⚠️ ${dmg}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 6. Tyre Pressure and Condition */}
                <div className="form-grid">
                  <div className="form-group">
                    <label className="form-label">6A. Tyre Pressure (PSI)</label>
                    <input
                      type="number"
                      className="form-input"
                      placeholder="e.g. 85"
                      value={formPressure}
                      onChange={e => setFormPressure(e.target.value)}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">6B. Tyre Condition</label>
                    <select
                      className="form-select"
                      value={formCondition}
                      onChange={e => setFormCondition(e.target.value)}
                    >
                      <option value="Good">🟢 Good (Operational)</option>
                      <option value="Warning">⚠️ Warning (Needs Monitoring)</option>
                      <option value="Critical">🔴 Critical (Immediate Action Required)</option>
                    </select>
                  </div>
                </div>

                {/* 7. Photo upload of the damaged road or tyre */}
                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">7. Photo Upload (Damaged Road or Tyre)</label>
                  
                  {formPhoto ? (
                    <div className="photo-preview-box">
                      <img src={formPhoto} alt="Attached Road/Tyre" className="photo-preview-img" />
                      <button
                        type="button"
                        className="remove-photo-btn"
                        onClick={() => setFormPhoto(null)}
                      >
                        ✕ Remove Photo
                      </button>
                    </div>
                  ) : (
                    <div className="photo-upload-area" onClick={() => document.getElementById('web-file-input').click()}>
                      <div style={{ fontSize: '32px' }}>📷</div>
                      <div style={{ fontSize: '13px', fontWeight: 700 }}>Click to browse or drag photo of road / tyre</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Supports JPG, PNG, WEBP</div>
                    </div>
                  )}

                  <input
                    id="web-file-input"
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={e => {
                      const file = e.target.files[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = () => setFormPhoto(reader.result);
                        reader.readAsDataURL(file);
                      }
                    }}
                  />

                  {/* Preset test photos */}
                  <div className="preset-photos-row">
                    <span style={{ fontSize: '11px', color: 'var(--text-muted)', alignSelf: 'center' }}>ATTACH TEST PRESETS:</span>
                    <button type="button" className="preset-photo-btn" onClick={() => setFormPhoto(SAMPLE_PHOTOS.pothole)}>
                      🕳️ Pothole Damage
                    </button>
                    <button type="button" className="preset-photo-btn" onClick={() => setFormPhoto(SAMPLE_PHOTOS.rock)}>
                      ⛰️ Sharp Rock Cut
                    </button>
                    <button type="button" className="preset-photo-btn" onClick={() => setFormPhoto(SAMPLE_PHOTOS.mud)}>
                      💧 Mud Rut Wheel Slip
                    </button>
                  </div>
                </div>

                {/* 8. Additional Notes */}
                <div className="form-group" style={{ marginBottom: '22px' }}>
                  <label className="form-label">8. Driver Notes & Incident Observations</label>
                  <textarea
                    className="form-textarea"
                    placeholder="Describe impact shock, vibration, road surface depth, or sound..."
                    value={formNotes}
                    onChange={e => setFormNotes(e.target.value)}
                  ></textarea>
                </div>

                {/* Submit Report button */}
                <button
                  type="submit"
                  className="submit-btn"
                  disabled={submittingReport}
                >
                  {submittingReport ? 'Submitting to Firebase Firestore...' : '🚨 SUBMIT ROAD CONDITION REPORT'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 4: FLEET TYRE HEALTH & TPMS */}
        {/* ============================================================ */}
        {activeTab === 'fleet' && (
          <div className="dashboard-grid">
            <div className="content-card">
              <h2 className="card-title">🛞 6-Tyre Vehicle Configuration: D-101</h2>
              <p className="card-subtitle">Visual positions and physical layout</p>

              <div className="tyre-diagram" style={{ marginTop: '20px' }}>
                <div className="chassis-box">
                  <div className="chassis-label">
                    HAUL TRUCK<br />CHASSIS
                  </div>
                  <div className="wheel-slot wheel-fl critical">FL</div>
                  <div className="wheel-slot wheel-fr good">FR</div>
                  <div className="wheel-slot wheel-ml warning">ML</div>
                  <div className="wheel-slot wheel-mr good">MR</div>
                  <div className="wheel-slot wheel-rl good">RL</div>
                  <div className="wheel-slot wheel-rr warning">RR</div>
                </div>
              </div>
            </div>

            <div className="content-card">
              <h2 className="card-title">📋 Active Fleet Tyres</h2>
              <p className="card-subtitle">Real-time status synced from database</p>

              <div style={{ marginTop: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {tyres.slice(0, 6).map(tyre => (
                  <div key={tyre.id} className="info-block" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontWeight: 800 }}>{tyre.id} · Dumper {tyre.dumperId}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        Position: {tyre.position} · Pressure: {tyre.pressure || '—'} PSI
                      </div>
                    </div>
                    <span className={`badge badge-${(tyre.status || 'Good').toLowerCase()}`}>
                      {tyre.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Maintenance Review & Assignment Modal */}
      {activeModalReport && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <div>
                <span className="brand-badge">MAINTENANCE TEAM MONITORING</span>
                <div className="modal-title" style={{ marginTop: '4px' }}>
                  {activeModalReport.dumperId} · {activeModalReport.roadLocation}
                </div>
              </div>
              <button className="modal-close" onClick={() => setActiveModalReport(null)}>✕</button>
            </div>

            <div className="modal-body">
              {/* Update Status */}
              <div className="form-group">
                <label className="form-label">Maintenance Status</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {['Pending', 'In Progress', 'Completed'].map(st => (
                    <button
                      key={st}
                      type="button"
                      className={`filter-pill ${modalStatus === st ? 'active' : ''}`}
                      onClick={() => setModalStatus(st)}
                    >
                      {st === 'Completed' ? '✅ Completed' : st === 'In Progress' ? '🔧 In Progress' : '⏳ Pending'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Priority */}
              <div className="form-group">
                <label className="form-label">Assigned Priority</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  {['Low', 'Medium', 'High', 'Critical'].map(p => (
                    <button
                      key={p}
                      type="button"
                      className={`filter-pill ${modalPriority === p ? 'active' : ''}`}
                      onClick={() => setModalPriority(p)}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              {/* Task Type */}
              <div className="form-group">
                <label className="form-label">Assign Inspection / Repair Task</label>
                <select
                  className="form-select"
                  value={modalTask}
                  onChange={e => setModalTask(e.target.value)}
                >
                  <option value="Visual Inspection">Visual Physical Inspection</option>
                  <option value="Pressure Correction">Pressure & Valve Correction</option>
                  <option value="Puncture Repair">Puncture Repair / Patch Kit</option>
                  <option value="Tyre Replacement">Tyre Replacement</option>
                  <option value="Tyre Rotation">Tyre Rotation</option>
                  <option value="Road Surface Inspection">Road Surface Inspection Request</option>
                </select>
              </div>

              {/* Technician */}
              <div className="form-group">
                <label className="form-label">Assign Technician</label>
                <input
                  type="text"
                  className="form-input"
                  value={modalTech}
                  onChange={e => setModalTech(e.target.value)}
                  placeholder="e.g. Arun Singh, Ravi Kumar..."
                />
              </div>

              {/* Service Notes */}
              <div className="form-group">
                <label className="form-label">Service Notes & Work Performed</label>
                <textarea
                  className="form-textarea"
                  value={modalNotes}
                  onChange={e => setModalNotes(e.target.value)}
                  placeholder="Record tyre tread depth measured, patch vulcanization details, or road condition confirmation..."
                ></textarea>
              </div>

              {/* Confirmed Damage Cause */}
              <div className="form-group">
                <label className="form-label">Confirmed Tyre Damage Cause (Technician Verification)</label>
                <input
                  type="text"
                  className="form-input"
                  value={modalConfirmedCause}
                  onChange={e => setModalConfirmedCause(e.target.value)}
                  placeholder="e.g. Confirmed carcass impact fracture from sharp pothole edge strike"
                />
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  * Once entered, status changes from "Possible Cause" to "Confirmed Cause".
                </div>
              </div>

              {/* Road Inspection Recommendation */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
                <input
                  type="checkbox"
                  id="chk-road-insp"
                  checked={modalRoadInspection}
                  onChange={e => setModalRoadInspection(e.target.checked)}
                />
                <label htmlFor="chk-road-insp" style={{ fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}>
                  Recommend Civil Road Surface Grading & Inspection for "{activeModalReport.roadLocation}"
                </label>
              </div>
            </div>

            <div className="modal-footer">
              <button
                className="role-btn"
                onClick={() => setActiveModalReport(null)}
              >
                Cancel
              </button>
              <button
                className="btn-assign"
                onClick={handleSaveAction}
                disabled={savingAction}
              >
                {savingAction ? 'Saving...' : '💾 Save & Update to Firebase'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Photo Enlarge Modal */}
      {photoViewerUrl && (
        <div className="modal-overlay" onClick={() => setPhotoViewerUrl(null)}>
          <div style={{ maxWidth: '800px', width: '90%', position: 'relative' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontWeight: 800 }}>Uploaded Damage / Road Inspection Photo</span>
              <button className="modal-close" onClick={() => setPhotoViewerUrl(null)}>✕</button>
            </div>
            <img
              src={photoViewerUrl}
              alt="Full Preview"
              style={{ width: '100%', maxHeight: '80vh', objectFit: 'contain', borderRadius: 'var(--radius-md)' }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

ReactDOM.render(<App />, document.getElementById('root'));
