// screens/TyreDetailScreen.js
// Phase 12: Full tyre detail with all actions

import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  ActivityIndicator, Alert
} from 'react-native';
import { getTyreById } from '../services/tyreService';
import { getAllMaintenance } from '../services/maintenanceService';
import { getRoadConditions, getTyreInspections, getTyreReadings } from '../services/monitoringService';
import { getAllAlerts } from '../services/alertService';
import Colors from '../constants/colors';

const statusColor = (s) => ({ Good: Colors.good, Warning: Colors.warning, Critical: Colors.critical }[s] || Colors.textMuted);
const statusBg = (s) => ({ Good: Colors.goodBg, Warning: Colors.warningBg, Critical: Colors.criticalBg }[s] || Colors.surfaceLight);

const InfoRow = ({ label, value, valueColor }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={[styles.infoValue, valueColor ? { color: valueColor } : {}]}>{value ?? '—'}</Text>
  </View>
);

const ActionButton = ({ emoji, label, color, onPress }) => (
  <TouchableOpacity style={[styles.actionBtn, { borderColor: color || Colors.primary }]} onPress={onPress}>
    <Text style={styles.actionEmoji}>{emoji}</Text>
    <Text style={[styles.actionLabel, { color: color || Colors.primary }]}>{label}</Text>
  </TouchableOpacity>
);

export default function TyreDetailScreen({ route, navigation }) {
  const { tyreId } = route.params;
  const [tyre, setTyre] = useState(null);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState([]);
  const [readings, setReadings] = useState([]);
  const [inspections, setInspections] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [roadCondition, setRoadCondition] = useState(null);
  const [loadError, setLoadError] = useState('');

  const fetchData = async () => {
    try {
      setLoadError('');
      const [tyreRes, maintRes] = await Promise.all([
        getTyreById(tyreId),
        getAllMaintenance(),
      ]);
      setTyre(tyreRes.data);
      const all = maintRes.data || [];
      setHistory(all.filter(r => r.tyreId === tyreId).slice(0, 3));
      const monitoringResults = await Promise.allSettled([
        getTyreReadings(tyreId),
        getTyreInspections(tyreId),
        getAllAlerts(),
        getRoadConditions(tyreRes.data?.dumperId),
      ]);
      const [readingResult, inspectionResult, alertResult, roadResult] = monitoringResults;
      if (readingResult.status === 'fulfilled') setReadings(readingResult.value.data || []);
      if (inspectionResult.status === 'fulfilled') setInspections(inspectionResult.value.data || []);
      if (alertResult.status === 'fulfilled') {
        setAlerts((alertResult.value.data || []).filter(a => a.tyreId === tyreId && a.status !== 'Resolved').slice(0, 5));
      }
      if (roadResult.status === 'fulfilled') {
        setRoadCondition((roadResult.value.data || []).find(item => item.tyreId === tyreId) || (roadResult.value.data || [])[0] || null);
      }
      const failedMonitoring = monitoringResults.find(result => result.status === 'rejected');
      if (failedMonitoring) {
        setLoadError(failedMonitoring.reason?.response?.data?.message || failedMonitoring.reason?.message || 'Some extended monitoring data is unavailable.');
      }
    } catch (e) {
      const message = e.response?.data?.message || e.message || 'Unable to load tyre details.';
      setLoadError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [tyreId]);

  // Focus listener to re-fetch when returning from sub-screens
  useEffect(() => {
    const unsubscribe = navigation.addListener('focus', fetchData);
    return unsubscribe;
  }, [navigation]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading tyre details...</Text>
      </View>
    );
  }

  const sc = statusColor(tyre?.status);
  const sb = statusBg(tyre?.status);

  // Calculate status reason for display
  const getStatusReason = () => {
    if (!tyre) return '';
    if (tyre.condition === 'Damaged') return 'Tyre has reported damage';
    if (readings[0]?.reasons?.length) return readings[0].reasons.join(' ');
    if (['Critical', 'Warning'].includes(tyre.status)) return `Recorded tyre status: ${tyre.status}. Review the inspection history and active alerts.`;
    if (tyre.status === 'Good') return 'Existing tyre record is marked Good; verify against a qualified inspection and manufacturer limits.';
    return 'No classification available; verify against manufacturer limits and a qualified inspection.';
  };

  if (loadError && !tyre) {
    return (
      <View style={styles.center}>
        <Text style={styles.reasonText}>{loadError}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={fetchData}><Text style={styles.actionLabel}>Retry</Text></TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      {/* Status Banner */}
      <View style={[styles.statusBanner, { backgroundColor: sb, borderColor: sc }]}>
        <Text style={styles.tyreIdText}>{tyre?.id}</Text>
        <View style={[styles.statusPill, { backgroundColor: sc }]}>
          <Text style={styles.statusPillText}>{tyre?.status?.toUpperCase()}</Text>
        </View>
        <Text style={styles.positionText}>{tyre?.position}</Text>
        <Text style={[styles.reasonText, { color: sc }]}>⚠ {getStatusReason()}</Text>
      </View>
      {loadError ? <Text style={styles.monitoringError}>{loadError}</Text> : null}

      {/* Pressure & Tread */}
      <View style={styles.metricsRow}>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>CURRENT PRESSURE</Text>
          <Text style={[styles.metricValue, { color: statusColor(tyre?.status) }]}>
            {tyre?.pressure} <Text style={styles.metricUnit}>PSI</Text>
          </Text>
          <Text style={styles.metricSub}>Compare with configured manufacturer limits</Text>
        </View>
        <View style={styles.metricCard}>
          <Text style={styles.metricLabel}>TREAD DEPTH</Text>
          <Text style={[styles.metricValue, { color: tyre?.tread < 50 ? Colors.critical : tyre?.tread < 70 ? Colors.warning : Colors.good }]}>
            {tyre?.tread}<Text style={styles.metricUnit}>%</Text>
          </Text>
          <Text style={styles.metricSub}>Min: 50% (Warning)</Text>
        </View>
      </View>

      {/* Tyre Details */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Tyre Information</Text>
        <InfoRow label="Dumper" value={tyre?.dumperId} />
        <InfoRow label="Brand" value={tyre?.brand} />
        <InfoRow label="Size" value={tyre?.size} />
        <InfoRow label="Condition" value={tyre?.condition} valueColor={statusColor(tyre?.status)} />
        <InfoRow label="Installation Date" value={tyre?.installationDate} />
        <InfoRow label="Usage Hours" value={tyre?.totalUsageHours ? `${tyre.totalUsageHours} hrs` : null} />
        <InfoRow label="Last Service" value={tyre?.lastServiceDate} />
        <InfoRow label="Next Service" value={tyre?.nextServiceDate} />
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Road-condition recommendation</Text>
        {roadCondition ? (
          <>
            <InfoRow label="Selected road" value={roadCondition.roadCondition} />
            <InfoRow label="Recommendation status" value={roadCondition.recommendation?.status} />
            <InfoRow label="General category" value={roadCondition.recommendation?.recommendedTyreCategory || 'More information required'} />
            {roadCondition.recommendation?.verificationNote ? <Text style={styles.historyTech}>{roadCondition.recommendation.verificationNote}</Text> : null}
          </>
        ) : (
          <Text style={styles.historyTech}>No road condition has been recorded for this dumper.</Text>
        )}
        <TouchableOpacity style={styles.inlineButton} onPress={() => navigation.navigate('RoadCondition', { tyreId, dumperId: tyre?.dumperId })}>
          <Text style={styles.actionLabel}>Record road condition</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Current readings & recent trend</Text>
        {readings.length === 0
          ? <Text style={styles.historyTech}>No readings recorded. Physical TPMS sensors are not connected.</Text>
          : readings.slice(0, 5).map((reading, i) => (
            <View key={reading.id || i} style={styles.historyItem}>
              <View style={styles.historyContent}>
                <Text style={styles.historyType}>
                  {reading.pressure != null ? `${reading.pressure} PSI` : 'Pressure —'}
                  {'  ·  '}
                  {reading.temperature != null ? `${reading.temperature} °C` : 'Temperature —'}
                </Text>
                <Text style={styles.historyTech}>{reading.source || 'Manual'} · {reading.status || 'Unclassified'}</Text>
                <Text style={styles.historyDate}>{reading.measuredAt ? new Date(reading.measuredAt).toLocaleString() : ''}</Text>
              </View>
            </View>
          ))}
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Inspection history</Text>
        {inspections.length === 0
          ? <Text style={styles.historyTech}>No manual inspection records.</Text>
          : inspections.slice(0, 3).map((inspection, i) => (
            <View key={inspection.id || i} style={styles.historyItem}>
              <View style={styles.historyContent}>
                <Text style={styles.historyType}>{inspection.treadCondition}{inspection.damageType ? ` · ${inspection.damageType}` : ''}</Text>
                <Text style={styles.historyTech}>{inspection.description}</Text>
                <Text style={styles.historyDate}>{inspection.inspector} · {new Date(inspection.reportedAt).toLocaleString()}</Text>
              </View>
            </View>
          ))}
      </View>

      {alerts.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Active alerts</Text>
          {alerts.map((item, i) => (
            <View key={item.id || i} style={styles.historyItem}>
              <Text style={[styles.historyType, { color: item.category === 'Critical' ? Colors.critical : Colors.warning }]}>{item.message}</Text>
              <Text style={styles.historyTech}>{item.reason || item.details}</Text>
              {item.nextAction ? <Text style={styles.historyTech}>Next: {item.nextAction}</Text> : null}
            </View>
          ))}
        </View>
      )}

      {/* Actions */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Actions</Text>
        <View style={styles.actionsGrid}>
          <ActionButton emoji="📈" label="Record Reading"
            onPress={() => navigation.navigate('TyreReading', { tyreId: tyre.id, dumperId: tyre.dumperId, operatingHours: tyre.totalUsageHours })} />
          <ActionButton emoji="🔎" label="Record Inspection" color={Colors.warning}
            onPress={() => navigation.navigate('TyreInspection', { tyreId: tyre.id, dumperId: tyre.dumperId })} />
          <ActionButton emoji="💨" label="Update Pressure"
            onPress={() => navigation.navigate('UpdatePressure', { tyreId: tyre.id, currentPressure: tyre.pressure })} />
          <ActionButton emoji="🔴" label="Report Damage" color={Colors.critical}
            onPress={() => navigation.navigate('ReportDamage', { tyreId: tyre.id })} />
          <ActionButton emoji="🔧" label="Add Maintenance"
            onPress={() => navigation.navigate('AddMaintenance', { tyreId: tyre.id })} />
          <ActionButton emoji="🔄" label="Replace Tyre" color={Colors.warning}
            onPress={() => navigation.navigate('ReplaceTyre', { tyreId: tyre.id, dumperId: tyre.dumperId })} />
        </View>
      </View>

      {/* Recent Maintenance */}
      {history.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recent Maintenance</Text>
          {history.map((record, i) => (
            <View key={record.id || i} style={styles.historyItem}>
              <View style={styles.historyDot} />
              <View style={styles.historyContent}>
                <Text style={styles.historyType}>{record.serviceType}</Text>
                <Text style={styles.historyDate}>{record.date?.split('T')[0]}</Text>
                <Text style={styles.historyTech}>Technician: {record.technician}</Text>
              </View>
            </View>
          ))}
        </View>
      )}
      <View style={{ height: 30 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  retryButton: { backgroundColor: Colors.surface, padding: 12, borderRadius: 8, marginTop: 12 },
  monitoringError: { color: Colors.warning, marginHorizontal: 16, marginBottom: 10, fontSize: 12 },
  inlineButton: { alignSelf: 'flex-start', marginTop: 12, padding: 9, borderRadius: 8, backgroundColor: Colors.surfaceLight },
  loadingText: { color: Colors.textSecondary, marginTop: 12 },

  statusBanner: {
    margin: 16,
    borderRadius: 14,
    padding: 20,
    borderWidth: 2,
    alignItems: 'center',
  },
  tyreIdText: { fontSize: 28, fontWeight: '900', color: Colors.text, marginBottom: 8 },
  statusPill: { borderRadius: 8, paddingHorizontal: 14, paddingVertical: 4, marginBottom: 8 },
  statusPillText: { color: Colors.black, fontWeight: '900', fontSize: 14, letterSpacing: 2 },
  positionText: { fontSize: 15, color: Colors.textSecondary, marginBottom: 8 },
  reasonText: { fontSize: 13, fontStyle: 'italic', textAlign: 'center' },

  metricsRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 10, marginBottom: 10 },
  metricCard: {
    flex: 1, backgroundColor: Colors.surface, borderRadius: 12, padding: 16,
  },
  metricLabel: { fontSize: 10, color: Colors.textMuted, fontWeight: '600', letterSpacing: 1 },
  metricValue: { fontSize: 30, fontWeight: '900', marginTop: 4 },
  metricUnit: { fontSize: 14, fontWeight: '400' },
  metricSub: { fontSize: 11, color: Colors.textMuted, marginTop: 4 },

  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, margin: 16, marginTop: 0, marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '800', color: Colors.text, marginBottom: 14 },

  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: Colors.surfaceLight },
  infoLabel: { fontSize: 13, color: Colors.textSecondary },
  infoValue: { fontSize: 13, fontWeight: '600', color: Colors.text },

  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.surfaceLight,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  actionEmoji: { fontSize: 16 },
  actionLabel: { fontSize: 13, fontWeight: '700' },

  historyItem: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.primary, marginTop: 5 },
  historyContent: { flex: 1 },
  historyType: { fontSize: 14, fontWeight: '700', color: Colors.text },
  historyDate: { fontSize: 12, color: Colors.textMuted },
  historyTech: { fontSize: 12, color: Colors.textSecondary },
});
