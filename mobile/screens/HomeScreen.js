// screens/HomeScreen.js
// Phase 10: Dashboard home screen

import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, ActivityIndicator,
  TouchableOpacity, RefreshControl
} from 'react-native';
import { useAuth } from '../utils/authContext';
import { getAllTyres } from '../services/tyreService';
import { getAllAlerts } from '../services/alertService';
import { getDashboard } from '../services/monitoringService';
import { getRoadReportsSummary } from '../services/roadReportService';
import Colors from '../constants/colors';

const StatusBadge = ({ status }) => {
  const map = {
    Good: { bg: Colors.goodBg, text: Colors.good },
    Warning: { bg: Colors.warningBg, text: Colors.warning },
    Critical: { bg: Colors.criticalBg, text: Colors.critical },
    Unclassified: { bg: Colors.surfaceLight, text: Colors.textMuted },
  };
  const style = map[status] || map.Unclassified;
  return (
    <View style={[styles.badge, { backgroundColor: style.bg }]}>
      <Text style={[styles.badgeText, { color: style.text }]}>{status?.toUpperCase()}</Text>
    </View>
  );
};

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [tyres, setTyres] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [monitoring, setMonitoring] = useState(null);
  const [roadSummary, setRoadSummary] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [monitoringError, setMonitoringError] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    setLoadError('');
    try {
      const [tyreRes, alertRes] = await Promise.all([getAllTyres(), getAllAlerts()]);
      let allTyres = tyreRes.data || [];
      // Operator only sees their assigned dumper's tyres
      if (user?.role === 'Operator' && user?.assignedDumper) {
        allTyres = allTyres.filter(t => t.dumperId === user.assignedDumper);
      }
      setTyres(allTyres);
      const allowedIds = new Set(allTyres.map(tyre => tyre.id));
      setAlerts((alertRes.data || []).filter(a =>
        a.status !== 'Resolved' && (!user?.assignedDumper || a.dumperId === user.assignedDumper || allowedIds.has(a.tyreId)),
      ).slice(0, 5));
      try {
        const dashboardRes = await getDashboard(user?.role === 'Operator' ? user?.assignedDumper : undefined);
        setMonitoring(dashboardRes.data);
        if (dashboardRes.data?.roadReportSummary) {
          setRoadSummary(dashboardRes.data.roadReportSummary);
        }
        setMonitoringError('');
      } catch (dashboardError) {
        console.error('Dashboard monitoring fetch error:', dashboardError);
        setMonitoringError(dashboardError.response?.data?.message || dashboardError.message || 'Extended monitoring data is unavailable.');
      }
      try {
        const roadRes = await getRoadReportsSummary();
        if (roadRes.data) setRoadSummary(roadRes.data);
      } catch (roadError) {
        console.log('Road summary fetch (using fallback):', roadError.message);
      }
    } catch (e) {
      console.error('Home fetch error:', e);
      setLoadError(e.response?.data?.message || e.message || 'Unable to load dashboard data. Check the backend connection.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchData();
  }, []);

  const goodCount = tyres.filter(t => t.status === 'Good').length;
  const warningCount = tyres.filter(t => t.status === 'Warning').length;
  const criticalCount = tyres.filter(t => t.status === 'Critical').length;
  const unclassifiedCount = tyres.filter(t => !['Good', 'Warning', 'Critical'].includes(t.status)).length;
  const dumperCount = monitoring?.totalDumpers ?? new Set(tyres.map(t => t.dumperId).filter(Boolean)).size;
  const allowedTyreIds = new Set(tyres.map(t => t.id));
  const readings = Object.values(monitoring?.latestReadings || {})
    .filter(reading => allowedTyreIds.has(reading.tyreId))
    .sort((a, b) => String(b.measuredAt).localeCompare(String(a.measuredAt)));
  const selectedRoad = (monitoring?.recentRoadConditions || [])
    .find(item => user?.role !== 'Operator' || !user?.assignedDumper || item.dumperId === user.assignedDumper);
  const trendReading = readings.find(reading => monitoring?.trends?.[reading.tyreId]?.length > 1);
  const trend = trendReading ? monitoring.trends[trendReading.tyreId] : [];
  const activeAlerts = monitoring?.activeAlerts?.filter(a => a.status !== 'Resolved') || alerts;
  const problemCounts = monitoring?.problemCounts || {};

  const TrendChart = ({ title, unit, field, data }) => {
    const values = data.map(item => item[field]).filter(value => Number.isFinite(value));
    if (!values.length) return null;
    const min = Math.min(...values);
    const max = Math.max(...values);
    return (
      <View style={styles.trendBlock}>
        <Text style={styles.trendTitle}>{title} ({unit})</Text>
        <View style={styles.chartBars}>
          {values.map((value, index) => (
            <View key={`${field}-${index}`} style={styles.barColumn}>
              <Text style={styles.barValue}>{value}</Text>
              <View style={[styles.chartBar, { height: max === min ? 34 : 12 + ((value - min) / (max - min)) * 46 }]} />
            </View>
          ))}
        </View>
        <Text style={styles.chartCaption}>Recorded history · oldest to newest</Text>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
    >
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back,</Text>
          <Text style={styles.userName}>{user?.name}</Text>
          <View style={styles.rolePill}>
            <Text style={styles.roleText}>{user?.role}</Text>
          </View>
        </View>
        <Text style={styles.headerIcon}>🚛</Text>
      </View>

      {/* Assigned Dumper (Operator only) */}
      {user?.role === 'Operator' && user?.assignedDumper && (
        <TouchableOpacity
          style={styles.assignedCard}
          onPress={() => navigation.navigate('Dumpers')}
        >
          <Text style={styles.assignedLabel}>MY ASSIGNED DUMPER</Text>
          <Text style={styles.assignedDumper}>{user.assignedDumper}</Text>
          <Text style={styles.assignedHint}>Tap to view details →</Text>
        </TouchableOpacity>
      )}

      {loadError ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorText}>Dashboard could not load: {loadError}</Text>
          <TouchableOpacity onPress={fetchData}><Text style={styles.seeAll}>Retry</Text></TouchableOpacity>
        </View>
      ) : null}

      {/* Quick Action Buttons for Operator & Maintenance Team */}
      <View style={styles.quickActionsContainer}>
        <TouchableOpacity
          style={[styles.quickActionBtn, { backgroundColor: Colors.primary }]}
          onPress={() => navigation.navigate('RoadReport')}
        >
          <Text style={styles.quickActionIcon}>🚨</Text>
          <View style={styles.quickActionTextCol}>
            <Text style={styles.quickActionTitle}>Report Road Hazard</Text>
            <Text style={styles.quickActionSub}>Potholes, rough road & damage</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.quickActionBtn, { backgroundColor: '#0284C7' }]}
          onPress={() => navigation.navigate('RoadAlerts')}
        >
          <Text style={styles.quickActionIcon}>🔔</Text>
          <View style={styles.quickActionTextCol}>
            <Text style={[styles.quickActionTitle, { color: Colors.text }]}>Road Alerts Page</Text>
            <Text style={[styles.quickActionSub, { color: '#E0F2FE' }]}>Review, priority & tasks</Text>
          </View>
        </TouchableOpacity>
      </View>

      {/* Admin Dashboard: Road Condition Monitoring */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.adminTag}>ADMIN & MONITORING DASHBOARD</Text>
          <Text style={styles.sectionTitle}>Road Condition & Tyre Alerts</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('RoadAlerts')}>
          <Text style={styles.seeAll}>View All →</Text>
        </TouchableOpacity>
      </View>

      {/* 5 Prompt Summary Cards */}
      <View style={styles.roadSummaryGrid}>
        <View style={styles.roadSummaryCard}>
          <Text style={styles.roadSummaryNum}>{roadSummary?.totalRoadReports ?? 0}</Text>
          <Text style={styles.roadSummaryLabel}>Total Road Reports</Text>
        </View>
        <View style={[styles.roadSummaryCard, { borderColor: '#F59E0B' }]}>
          <Text style={[styles.roadSummaryNum, { color: '#F59E0B' }]}>{roadSummary?.roughRoadLocations ?? 0}</Text>
          <Text style={styles.roadSummaryLabel}>Rough Road Locations</Text>
        </View>
        <View style={[styles.roadSummaryCard, { borderColor: '#EC4899' }]}>
          <Text style={[styles.roadSummaryNum, { color: '#EC4899' }]}>{roadSummary?.tyresReportedDamaged ?? 0}</Text>
          <Text style={styles.roadSummaryLabel}>Tyres Reported Damaged</Text>
        </View>
      </View>

      <View style={[styles.roadSummaryGrid, { marginTop: 8 }]}>
        <View style={[styles.roadSummaryCard, { borderColor: '#38BDF8' }]}>
          <Text style={[styles.roadSummaryNum, { color: '#38BDF8' }]}>{roadSummary?.pendingInspections ?? 0}</Text>
          <Text style={styles.roadSummaryLabel}>Pending Inspections</Text>
        </View>
        <View style={[styles.roadSummaryCard, { borderColor: Colors.critical }]}>
          <Text style={[styles.roadSummaryNum, { color: Colors.critical }]}>{roadSummary?.criticalAlerts ?? 0}</Text>
          <Text style={styles.roadSummaryLabel}>Critical Alerts</Text>
        </View>
      </View>

      {/* Table / Chart: Road Locations with Highest Tyre Damage Reports */}
      {roadSummary?.locationsWithHighestDamage?.length > 0 && (
        <View style={styles.rankingSection}>
          <View style={styles.rankingHeader}>
            <Text style={styles.rankingTitle}>Highest Tyre Damage by Road Location</Text>
            <Text style={styles.rankingSub}>Route incident frequency & inspection recommendations</Text>
          </View>
          {roadSummary.locationsWithHighestDamage.slice(0, 4).map((item, idx) => {
            const maxDamage = Math.max(...roadSummary.locationsWithHighestDamage.map(l => l.damagedTyres || 1), 1);
            const barWidthPercent = Math.min(100, Math.max(15, (item.damagedTyres / maxDamage) * 100));
            return (
              <View key={item.location} style={styles.rankingRow}>
                <View style={styles.rankingRowTop}>
                  <Text style={styles.rankingLocName}>
                    <Text style={styles.rankingRank}>#{idx + 1} </Text>
                    {item.location}
                  </Text>
                  <View style={styles.rankingStatPill}>
                    <Text style={styles.rankingStatVal}>{item.damagedTyres} damaged</Text>
                    <Text style={styles.rankingStatTotal}>({item.totalReports} total)</Text>
                  </View>
                </View>

                {/* Bar chart meter */}
                <View style={styles.barTrack}>
                  <View style={[
                    styles.barFill,
                    {
                      width: `${barWidthPercent}%`,
                      backgroundColor: item.damagedTyres >= 2 ? Colors.critical : item.damagedTyres === 1 ? Colors.warning : Colors.primary
                    }
                  ]} />
                </View>

                {item.recommendedRoadInspection && (
                  <View style={styles.rankingAlertTag}>
                    <Text style={styles.rankingAlertText}>
                      ⚠️ Repeated tyre damage ({item.totalReports} reports) — Road inspection recommended!
                    </Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>
      )}

      {/* Stats Section */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Tyre Overview</Text>
      </View>

      <View style={styles.statsRow}>
        <View style={[styles.statCard, { flex: 1 }]}>
          <Text style={styles.statNumber}>{dumperCount}</Text>
          <Text style={styles.statLabel}>Dumpers monitored</Text>
        </View>
        {unclassifiedCount > 0 ? (
          <Text style={styles.unclassifiedNote}>{unclassifiedCount} tyre record(s) are unclassified or need inspection.</Text>
        ) : null}
        <View style={[styles.statCard, { flex: 2 }]}>
          <Text style={styles.statNumber}>{tyres.length}</Text>
          <Text style={styles.statLabel}>Total Tyres</Text>
        </View>
      </View>
      <View style={styles.statsRow}>
        <View style={[styles.statCard, { borderColor: Colors.good }]}>
          <Text style={[styles.statNumber, { color: Colors.good }]}>{goodCount}</Text>
          <Text style={styles.statLabel}>✅ Good</Text>
        </View>
        <View style={[styles.statCard, { borderColor: Colors.warning }]}>
          <Text style={[styles.statNumber, { color: Colors.warning }]}>{warningCount}</Text>
          <Text style={styles.statLabel}>⚠️ Warning</Text>
        </View>
        <View style={[styles.statCard, { borderColor: Colors.critical }]}>
          <Text style={[styles.statNumber, { color: Colors.critical }]}>{criticalCount}</Text>
          <Text style={styles.statLabel}>🔴 Critical</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.guidanceCard} onPress={() => navigation.navigate('RoadCondition')}>
        <Text style={styles.sectionTitle}>Road condition & tyre guidance</Text>
        {selectedRoad ? (
          <>
            <Text style={styles.guidanceRoad}>{selectedRoad.roadCondition}</Text>
            <Text style={styles.guidanceBody}>
              {selectedRoad.recommendation?.recommendedTyreCategory || selectedRoad.recommendation?.status || 'More information required'}
            </Text>
            <Text style={styles.guidanceMeta}>
              Dumper {selectedRoad.dumperId} · {selectedRoad.recommendation?.status || 'Not assessed'}
            </Text>
          </>
        ) : (
          <Text style={styles.guidanceBody}>No road condition recorded. Select the current operating surface to see general tyre-category guidance.</Text>
        )}
        <Text style={styles.seeAll}>Record / view recommendations →</Text>
      </TouchableOpacity>

      {monitoringError ? <Text style={styles.monitoringError}>Extended monitoring data unavailable: {monitoringError}</Text> : null}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Latest tyre readings</Text>
        <Text style={styles.simulatedLabel}>Manual / gateway records</Text>
      </View>
      {readings.length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyText}>No sensor readings recorded. Physical TPMS integration is not connected.</Text></View>
      ) : (
        <>
          {readings.slice(0, 4).map(reading => (
            <TouchableOpacity
              key={reading.id}
              style={styles.readingCard}
              onPress={() => navigation.navigate('TyreDetail', { tyreId: reading.tyreId })}
            >
              <View style={styles.readingHeader}>
                <Text style={styles.alertMessage}>{reading.tyreId} · Dumper {reading.dumperId}</Text>
                <StatusBadge status={reading.status || 'Unclassified'} />
              </View>
              <Text style={styles.readingValues}>
                Pressure: {reading.pressure == null ? '—' : `${reading.pressure} PSI`}  ·  Temperature: {reading.temperature == null ? '—' : `${reading.temperature} °C`}
              </Text>
              <Text style={styles.alertMeta}>
                {reading.source} · {new Date(reading.measuredAt).toLocaleString()}
                {reading.operatingHours == null ? '' : ` · ${reading.operatingHours} operating hours`}
              </Text>
            </TouchableOpacity>
          ))}
          {trend.length > 1 ? (
            <View style={styles.trendCard}>
              <Text style={styles.sectionTitle}>Reading trends · {trendReading.tyreId}</Text>
              <TrendChart title="Pressure" unit="PSI" field="pressure" data={trend} />
              <TrendChart title="Temperature" unit="°C" field="temperature" data={trend} />
            </View>
          ) : null}
        </>
      )}

      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Problems by type</Text>
      </View>
      {Object.keys(problemCounts).length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyText}>No recorded problem reports.</Text></View>
      ) : (
        <View style={styles.problemCard}>
          {Object.entries(problemCounts).map(([type, count]) => (
            <View key={type} style={styles.problemRow}><Text style={styles.problemLabel}>{type}</Text><Text style={styles.problemCount}>{count}</Text></View>
          ))}
        </View>
      )}

      {/* Recent Alerts */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Recent Alerts</Text>
        <TouchableOpacity onPress={() => navigation.navigate('Alerts')}>
          <Text style={styles.seeAll}>See All →</Text>
        </TouchableOpacity>
      </View>

      {activeAlerts.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No active alerts recorded.</Text>
        </View>
      ) : (
        activeAlerts.slice(0, 5).map((alert, i) => (
          <View key={alert.id || i} style={styles.alertCard}>
            <View style={styles.alertHeader}>
              <Text style={styles.alertIcon}>
                {alert.category === 'Critical' ? '🔴' : '⚠️'}
              </Text>
              <StatusBadge status={alert.category} />
            </View>
            <Text style={styles.alertMessage}>{alert.message}</Text>
            <Text style={styles.alertDetail}>{alert.details}</Text>
            {alert.reason && alert.reason !== alert.details ? <Text style={styles.alertDetail}>Why: {alert.reason}</Text> : null}
            {alert.nextAction ? <Text style={styles.alertDetail}>Next: {alert.nextAction}</Text> : null}
            {alert.tyreId && (
              <Text style={styles.alertMeta}>Tyre: {alert.tyreId}</Text>
            )}
          </View>
        ))
      )}

      <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Recent tyre service</Text></View>
      {(monitoring?.maintenance || []).length === 0 ? (
        <View style={styles.emptyCard}><Text style={styles.emptyText}>No service history recorded.</Text></View>
      ) : (monitoring.maintenance.slice(0, 4).map((item, i) => (
        <View key={item.id || i} style={styles.serviceCard}>
          <Text style={styles.alertMessage}>{item.serviceType} · {item.tyreId}</Text>
          <Text style={styles.alertDetail}>{item.date ? new Date(item.date).toLocaleDateString() : 'Date unavailable'} · {item.technician || 'Technician not recorded'}</Text>
        </View>
      )))}

      <View style={{ height: 20 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  loadingText: { color: Colors.textSecondary, marginTop: 12 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    paddingTop: 52,
    backgroundColor: Colors.surface,
  },
  greeting: { fontSize: 14, color: Colors.textSecondary },
  userName: { fontSize: 22, fontWeight: '800', color: Colors.text, marginTop: 2 },
  rolePill: {
    backgroundColor: Colors.primary,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  roleText: { color: Colors.black, fontSize: 11, fontWeight: '700' },
  headerIcon: { fontSize: 40 },

  assignedCard: {
    backgroundColor: Colors.surfaceLight,
    margin: 16,
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
  },
  assignedLabel: { fontSize: 11, color: Colors.textMuted, fontWeight: '600', letterSpacing: 1 },
  assignedDumper: { fontSize: 28, fontWeight: '900', color: Colors.primary, marginVertical: 4 },
  assignedHint: { fontSize: 12, color: Colors.textSecondary },

  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 10,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: Colors.text },
  seeAll: { fontSize: 13, color: Colors.primary, fontWeight: '600' },

  statsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 10 },
  statCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  statNumber: { fontSize: 30, fontWeight: '900', color: Colors.text },
  statLabel: { fontSize: 12, color: Colors.textSecondary, marginTop: 4, textAlign: 'center' },
  unclassifiedNote: { color: Colors.textMuted, fontSize: 11, marginHorizontal: 18, marginTop: -2 },

  alertCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: Colors.critical,
  },
  alertHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  alertIcon: { fontSize: 16 },
  alertMessage: { fontSize: 15, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  alertDetail: { fontSize: 13, color: Colors.textSecondary },
  alertMeta: { fontSize: 12, color: Colors.textMuted, marginTop: 4 },

  emptyCard: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 16,
    alignItems: 'center',
  },
  emptyText: { color: Colors.good, fontSize: 14 },
  errorCard: { backgroundColor: Colors.criticalBg, margin: 16, padding: 14, borderRadius: 10 },
  errorText: { color: Colors.text, marginBottom: 8, fontSize: 13 },
  guidanceCard: { backgroundColor: Colors.surface, marginHorizontal: 16, marginTop: 14, padding: 16, borderRadius: 12, borderLeftWidth: 4, borderLeftColor: Colors.primary },
  guidanceRoad: { color: Colors.primary, fontSize: 14, fontWeight: '700', marginTop: 8 },
  guidanceBody: { color: Colors.text, fontSize: 13, lineHeight: 19, marginTop: 6 },
  guidanceMeta: { color: Colors.textMuted, fontSize: 11, marginTop: 6 },
  simulatedLabel: { color: Colors.textMuted, fontSize: 10, flexShrink: 1, textAlign: 'right' },
  monitoringError: { color: Colors.warning, fontSize: 12, marginHorizontal: 16, marginTop: 10 },
  readingCard: { backgroundColor: Colors.surface, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 10 },
  readingHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 },
  readingValues: { color: Colors.text, fontSize: 13, marginTop: 8 },
  trendCard: { backgroundColor: Colors.surface, marginHorizontal: 16, marginTop: 4, padding: 14, borderRadius: 10 },
  trendBlock: { marginTop: 12 },
  trendTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
  chartBars: { height: 74, flexDirection: 'row', alignItems: 'flex-end', gap: 7, borderBottomWidth: 1, borderColor: Colors.surfaceLight, marginTop: 6 },
  barColumn: { alignItems: 'center', justifyContent: 'flex-end', flex: 1, height: '100%' },
  barValue: { color: Colors.textMuted, fontSize: 8, marginBottom: 3 },
  chartBar: { width: '70%', backgroundColor: Colors.primary, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  chartCaption: { color: Colors.textMuted, fontSize: 9, marginTop: 3 },
  problemCard: { marginHorizontal: 16, backgroundColor: Colors.surface, borderRadius: 10, paddingHorizontal: 14 },
  problemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: Colors.surfaceLight },
  problemLabel: { color: Colors.textSecondary, fontSize: 13 },
  problemCount: { color: Colors.warning, fontWeight: '800' },
  serviceCard: { backgroundColor: Colors.surface, marginHorizontal: 16, marginBottom: 8, padding: 14, borderRadius: 10 },

  badge: { borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 1 },

  // Quick Action Buttons
  quickActionsContainer: { flexDirection: 'row', gap: 10, marginHorizontal: 16, marginTop: 10, marginBottom: 12 },
  quickActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  quickActionIcon: { fontSize: 20 },
  quickActionTextCol: { flex: 1 },
  quickActionTitle: { color: Colors.black, fontSize: 12, fontWeight: '900' },
  quickActionSub: { color: 'rgba(0,0,0,0.7)', fontSize: 10, marginTop: 1 },

  // Admin Road Summary Cards
  adminTag: { color: Colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1, marginBottom: 2 },
  roadSummaryGrid: { flexDirection: 'row', gap: 8, marginHorizontal: 16 },
  roadSummaryCard: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  roadSummaryNum: { color: Colors.text, fontSize: 20, fontWeight: '900' },
  roadSummaryLabel: { color: Colors.textMuted, fontSize: 10, fontWeight: '700', textAlign: 'center', marginTop: 3 },

  // Rankings Table / Chart
  rankingSection: {
    backgroundColor: Colors.surface,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  rankingHeader: { marginBottom: 10 },
  rankingTitle: { color: Colors.text, fontSize: 14, fontWeight: '800' },
  rankingSub: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  rankingRow: {
    paddingVertical: 9,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceLight,
  },
  rankingRowTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rankingLocName: { color: Colors.text, fontSize: 12, fontWeight: '700', flex: 1, marginRight: 8 },
  rankingRank: { color: Colors.primary, fontWeight: '900' },
  rankingStatPill: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rankingStatVal: { color: Colors.critical, fontSize: 11, fontWeight: '800' },
  rankingStatTotal: { color: Colors.textMuted, fontSize: 10 },
  barTrack: { height: 6, backgroundColor: Colors.background, borderRadius: 3, marginTop: 6, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  rankingAlertTag: {
    backgroundColor: '#78350F',
    borderRadius: 6,
    paddingVertical: 3,
    paddingHorizontal: 6,
    marginTop: 5,
    alignSelf: 'flex-start',
  },
  rankingAlertText: { color: '#FEF3C7', fontSize: 10, fontWeight: '700' },
});
