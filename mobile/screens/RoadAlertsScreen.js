// screens/RoadAlertsScreen.js
// Maintenance Team - Road Alerts Page & Maintenance Monitoring per Prompt Sections 2 & 3

import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, TouchableOpacity,
  ActivityIndicator, RefreshControl, Modal, TextInput,
  Image, ScrollView, Alert, Platform
} from 'react-native';
import { getRoadReports, updateRoadReport } from '../services/roadReportService';
import { useAuth } from '../utils/authContext';
import Colors from '../constants/colors';

const PRIORITY_TABS = ['All', 'Critical', 'High', 'Medium', 'Low'];
const STATUS_TABS = ['All', 'Pending', 'In Progress', 'Completed'];

const TECHNICIANS = ['Arun Singh', 'Ravi Kumar', 'Suresh Babu', 'Karthik Raja'];
const MAINTENANCE_TASKS = [
  'Visual Inspection',
  'Pressure Correction',
  'Puncture Repair / Patch',
  'Tyre Replacement',
  'Tyre Rotation',
  'Road Surface Inspection',
];

export default function RoadAlertsScreen({ navigation }) {
  const { user } = useAuth();
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedPriority, setSelectedPriority] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [activeReport, setActiveReport] = useState(null); // for edit/action modal
  const [photoModalUrl, setPhotoModalUrl] = useState(null); // for photo enlargement
  const [savingAction, setSavingAction] = useState(false);

  // Edit Action Form State
  const [editStatus, setEditStatus] = useState('Pending');
  const [editPriority, setEditPriority] = useState('High');
  const [editTech, setEditTech] = useState('');
  const [editTask, setEditTask] = useState('Visual Inspection');
  const [editServiceNotes, setEditServiceNotes] = useState('');
  const [editConfirmedCause, setEditConfirmedCause] = useState('');
  const [editRoadInspection, setEditRoadInspection] = useState(false);

  // Fetch reports from backend
  const fetchReports = async () => {
    try {
      const res = await getRoadReports();
      setReports(res.data || []);
    } catch (e) {
      console.error('Fetch road reports error:', e);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchReports();
  }, []);

  // Filtered reports
  const filteredReports = reports.filter((r) => {
    if (selectedPriority !== 'All' && r.priority !== selectedPriority) return false;
    if (selectedStatus !== 'All' && r.maintenanceStatus !== selectedStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchDumper = (r.dumperId || '').toLowerCase().includes(q);
      const matchLoc = (r.roadLocation || '').toLowerCase().includes(q);
      const matchCond = (r.roadCondition || '').toLowerCase().includes(q);
      if (!matchDumper && !matchLoc && !matchCond) return false;
    }
    return true;
  });

  // Calculate high-priority and route inspection stats
  const criticalCount = reports.filter((r) => r.priority === 'Critical' && r.maintenanceStatus !== 'Completed').length;
  const highCount = reports.filter((r) => r.priority === 'High' && r.maintenanceStatus !== 'Completed').length;
  const pendingCount = reports.filter((r) => r.maintenanceStatus === 'Pending').length;

  // Open action modal
  const handleOpenAction = (report) => {
    setActiveReport(report);
    setEditStatus(report.maintenanceStatus || 'Pending');
    setEditPriority(report.priority || 'High');
    setEditTech(report.assignedTechnician || user?.name || 'Arun Singh');
    setEditTask(report.assignedTask || 'Visual Inspection');
    setEditServiceNotes(report.serviceNotes || '');
    setEditConfirmedCause(report.confirmedDamageCause || '');
    setEditRoadInspection(Boolean(report.recommendRoadInspection));
  };

  // Submit action update
  const handleSaveAction = async () => {
    if (!activeReport) return;
    setSavingAction(true);
    try {
      const payload = {
        maintenanceStatus: editStatus,
        priority: editPriority,
        assignedTechnician: editTech,
        assignedTask: editTask,
        serviceNotes: editServiceNotes,
        confirmedDamageCause: editConfirmedCause,
        isConfirmedByMaintenance: Boolean(editConfirmedCause && editConfirmedCause.trim()),
        roadInspectionRecommended: editRoadInspection,
      };

      const res = await updateRoadReport(activeReport.id, payload);
      // Update local state
      setReports((prev) =>
        prev.map((r) => (r.id === activeReport.id ? { ...r, ...res.data } : r))
      );
      setActiveReport(null);
      Alert.alert('Status Updated', 'Maintenance status and service notes saved to Firebase.');
    } catch (e) {
      Alert.alert('Update Failed', e.response?.data?.message || e.message || 'Unable to update report.');
    } finally {
      setSavingAction(false);
    }
  };

  // Format date helper
  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoString;
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Loading road alerts...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.screenTag}>MAINTENANCE TEAM</Text>
            <Text style={styles.title}>Road Alerts & Monitoring</Text>
          </View>
          <TouchableOpacity
            style={styles.newReportBtn}
            onPress={() => navigation.navigate('RoadReport')}
          >
            <Text style={styles.newReportBtnText}>+ New Report</Text>
          </TouchableOpacity>
        </View>

        {/* Urgent Alert Banner */}
        {criticalCount > 0 && (
          <View style={styles.urgentBanner}>
            <Text style={styles.urgentBannerIcon}>🚨</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.urgentBannerTitle}>
                {criticalCount} CRITICAL ALERT{criticalCount > 1 ? 'S' : ''} REQUIRE IMMEDIATE ACTION
              </Text>
              <Text style={styles.urgentBannerSub}>
                Severe tyre damage / pothole impact detected. Check assigned vehicles.
              </Text>
            </View>
          </View>
        )}

        {/* Quick Stats Summary */}
        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiNum}>{reports.length}</Text>
            <Text style={styles.kpiLabel}>Total</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: Colors.critical }]}>
            <Text style={[styles.kpiNum, { color: Colors.critical }]}>{criticalCount}</Text>
            <Text style={styles.kpiLabel}>Critical</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: Colors.warning }]}>
            <Text style={[styles.kpiNum, { color: Colors.warning }]}>{highCount}</Text>
            <Text style={styles.kpiLabel}>High Priority</Text>
          </View>
          <View style={[styles.kpiCard, { borderColor: '#38BDF8' }]}>
            <Text style={[styles.kpiNum, { color: '#38BDF8' }]}>{pendingCount}</Text>
            <Text style={styles.kpiLabel}>Pending</Text>
          </View>
        </View>

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          placeholder="Search by dumper, route, or condition..."
          placeholderTextColor={Colors.textMuted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {/* Priority Filter Tabs */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabsScroll}>
          {PRIORITY_TABS.map((tab) => {
            const isSelected = selectedPriority === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.tabBtn, isSelected && styles.tabBtnActive]}
                onPress={() => setSelectedPriority(tab)}
              >
                <Text style={[styles.tabBtnText, isSelected && styles.tabBtnTextActive]}>
                  {tab === 'Critical' ? '🔴 Critical' :
                   tab === 'High' ? '⚠️ High' :
                   tab === 'Medium' ? '🟡 Medium' :
                   tab === 'Low' ? '🟢 Low' : tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Status Filter Tabs */}
        <View style={styles.statusTabsRow}>
          {STATUS_TABS.map((tab) => {
            const isSelected = selectedStatus === tab;
            return (
              <TouchableOpacity
                key={tab}
                style={[styles.statusTabBtn, isSelected && styles.statusTabBtnActive]}
                onPress={() => setSelectedStatus(tab)}
              >
                <Text style={[styles.statusTabText, isSelected && styles.statusTabTextActive]}>
                  {tab}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Reports List */}
      <FlatList
        data={filteredReports}
        keyExtractor={(item) => item.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyCard}>
            <Text style={styles.emptyIcon}>🛡️</Text>
            <Text style={styles.emptyTitle}>No Road Reports Found</Text>
            <Text style={styles.emptySub}>
              {selectedPriority !== 'All' || selectedStatus !== 'All'
                ? 'Try clearing filters or search query.'
                : 'No road alerts submitted yet.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const isCritical = item.priority === 'Critical';
          const isHigh = item.priority === 'High';
          const isCompleted = item.maintenanceStatus === 'Completed';
          const isInProgress = item.maintenanceStatus === 'In Progress';

          return (
            <View style={[
              styles.reportCard,
              isCritical && styles.reportCardCritical,
              isHigh && styles.reportCardHigh,
            ]}>
              {/* Card Header */}
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <Text style={styles.dumperTitle}>🚛 {item.dumperId}</Text>
                  <Text style={styles.locationTitle}>📍 {item.roadLocation}</Text>
                </View>

                {/* Priority & Status Badges */}
                <View style={styles.badgesCol}>
                  <View style={[
                    styles.priorityBadge,
                    {
                      backgroundColor: isCritical ? Colors.criticalBg :
                                       isHigh ? Colors.warningBg :
                                       item.priority === 'Medium' ? '#FEF08A22' : Colors.goodBg,
                      borderColor: isCritical ? Colors.critical :
                                   isHigh ? Colors.warning :
                                   item.priority === 'Medium' ? '#EAB308' : Colors.good,
                    }
                  ]}>
                    <Text style={[
                      styles.priorityBadgeText,
                      {
                        color: isCritical ? Colors.critical :
                               isHigh ? Colors.warning :
                               item.priority === 'Medium' ? '#EAB308' : Colors.good,
                      }
                    ]}>
                      {item.priority?.toUpperCase()}
                    </Text>
                  </View>

                  <View style={[
                    styles.statusBadge,
                    {
                      backgroundColor: isCompleted ? Colors.goodBg :
                                       isInProgress ? '#0284C722' : Colors.warningBg,
                    }
                  ]}>
                    <Text style={[
                      styles.statusBadgeText,
                      {
                        color: isCompleted ? Colors.good :
                               isInProgress ? '#38BDF8' : Colors.warning,
                      }
                    ]}>
                      {item.maintenanceStatus}
                    </Text>
                  </View>
                </View>
              </View>

              {/* Road Condition & Tyre Tag Bar */}
              <View style={styles.tagBar}>
                <View style={styles.conditionTag}>
                  <Text style={styles.tagText}>
                    Surface: <Text style={styles.tagHighlight}>{item.roadCondition}</Text>
                  </Text>
                </View>
                <View style={styles.tyreTag}>
                  <Text style={styles.tagText}>
                    Tyre: <Text style={styles.tagHighlight}>{item.tyrePosition}</Text>
                  </Text>
                </View>
                {item.tyrePressure ? (
                  <View style={styles.pressureTag}>
                    <Text style={styles.tagText}>
                      Pressure: <Text style={styles.tagHighlight}>{item.tyrePressure} PSI</Text>
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Repeat Route Warning */}
              {item.recommendRoadInspection && (
                <View style={styles.repeatBadge}>
                  <Text style={styles.repeatBadgeText}>
                    ⚠️ Route Repeat Alert: {item.routeIncidentCount || 2}+ tyre incidents on this route! Road inspection recommended.
                  </Text>
                </View>
              )}

              {/* Possible Cause vs Confirmed Cause */}
              <View style={styles.causeSection}>
                <Text style={styles.causeLabel}>
                  {item.isConfirmedByMaintenance ? '✅ CONFIRMED DAMAGE CAUSE:' : '🔍 POSSIBLE CAUSE (REPORTED / UNCONFIRMED):'}
                </Text>
                <Text style={[
                  styles.causeText,
                  item.isConfirmedByMaintenance && { color: '#38BDF8', fontWeight: '700' }
                ]}>
                  {item.isConfirmedByMaintenance ? item.confirmedDamageCause : item.possibleCause}
                </Text>
              </View>

              {/* Observed Damage Details */}
              <View style={styles.damageRow}>
                <Text style={styles.damageLabel}>Damage Observed: </Text>
                <Text style={[
                  styles.damageVal,
                  item.tyreDamageObserved !== 'None' && { color: Colors.critical }
                ]}>
                  {item.tyreDamageObserved || 'None'}
                </Text>
              </View>

              {/* Service / Maintenance Notes if any */}
              {item.serviceNotes ? (
                <View style={styles.serviceNotesBox}>
                  <Text style={styles.notesLabel}>👨‍🔧 Maintenance Service Notes:</Text>
                  <Text style={styles.notesText}>{item.serviceNotes}</Text>
                  {item.assignedTechnician ? (
                    <Text style={styles.techText}>Technician: {item.assignedTechnician} ({item.assignedTask || 'Inspection'})</Text>
                  ) : null}
                </View>
              ) : null}

              {/* Photo & Metadata Bar */}
              <View style={styles.cardFooter}>
                {item.photoUrl ? (
                  <TouchableOpacity
                    style={styles.photoThumbContainer}
                    onPress={() => setPhotoModalUrl(item.photoUrl)}
                  >
                    <Image source={{ uri: item.photoUrl }} style={styles.photoThumb} resizeMode="cover" />
                    <View style={styles.photoZoomBadge}>
                      <Text style={styles.photoZoomText}>🔍 View</Text>
                    </View>
                  </TouchableOpacity>
                ) : (
                  <View style={styles.noPhotoTag}>
                    <Text style={styles.noPhotoTagText}>No Photo</Text>
                  </View>
                )}

                <View style={styles.metaInfo}>
                  <Text style={styles.metaReportedBy}>Reported by: {item.operatorName || 'Operator'}</Text>
                  <Text style={styles.metaTimestamp}>{formatTime(item.reportedAt || item.createdAt)}</Text>
                </View>

                {/* Review & Assign Task Action Button */}
                <TouchableOpacity
                  style={[
                    styles.actionBtn,
                    isCritical && styles.actionBtnCritical,
                  ]}
                  onPress={() => handleOpenAction(item)}
                >
                  <Text style={styles.actionBtnText}>
                    {item.maintenanceStatus === 'Completed' ? 'Review / Edit' : 'Assign / Update →'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Action / Maintenance Assignment Modal */}
      {activeReport && (
        <Modal
          visible={Boolean(activeReport)}
          animationType="slide"
          transparent
          onRequestClose={() => setActiveReport(null)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTag}>MAINTENANCE ACTION</Text>
                  <Text style={styles.modalTitle}>
                    {activeReport.dumperId} · {activeReport.roadLocation}
                  </Text>
                </View>
                <TouchableOpacity onPress={() => setActiveReport(null)} style={styles.modalCloseBtn}>
                  <Text style={styles.modalCloseText}>✕</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                {/* 1. Maintenance Status Selector */}
                <Text style={styles.modalSectionLabel}>MAINTENANCE STATUS</Text>
                <View style={styles.modalPillsRow}>
                  {['Pending', 'In Progress', 'Completed'].map((st) => (
                    <TouchableOpacity
                      key={st}
                      style={[
                        styles.modalPill,
                        editStatus === st && styles.modalPillActive,
                        editStatus === st && st === 'Completed' && { backgroundColor: Colors.good + '25', borderColor: Colors.good }
                      ]}
                      onPress={() => setEditStatus(st)}
                    >
                      <Text style={[
                        styles.modalPillText,
                        editStatus === st && styles.modalPillTextActive,
                        editStatus === st && st === 'Completed' && { color: Colors.good }
                      ]}>
                        {st === 'Completed' ? '✅ Completed' : st === 'In Progress' ? '🔧 In Progress' : '⏳ Pending'}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 2. Priority Selector */}
                <Text style={styles.modalSectionLabel}>SEVERITY PRIORITY</Text>
                <View style={styles.modalPillsRow}>
                  {['Low', 'Medium', 'High', 'Critical'].map((pr) => (
                    <TouchableOpacity
                      key={pr}
                      style={[
                        styles.modalPill,
                        editPriority === pr && styles.modalPillActive,
                        editPriority === pr && pr === 'Critical' && { backgroundColor: Colors.critical + '25', borderColor: Colors.critical }
                      ]}
                      onPress={() => setEditPriority(pr)}
                    >
                      <Text style={[
                        styles.modalPillText,
                        editPriority === pr && styles.modalPillTextActive,
                        editPriority === pr && pr === 'Critical' && { color: Colors.critical }
                      ]}>
                        {pr}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 3. Assign Task */}
                <Text style={styles.modalSectionLabel}>ASSIGN MAINTENANCE TASK</Text>
                <View style={styles.modalChipGrid}>
                  {MAINTENANCE_TASKS.map((task) => (
                    <TouchableOpacity
                      key={task}
                      style={[styles.modalTaskChip, editTask === task && styles.modalTaskChipActive]}
                      onPress={() => setEditTask(task)}
                    >
                      <Text style={[styles.modalTaskText, editTask === task && styles.modalTaskTextActive]}>
                        {task}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 4. Assign Technician */}
                <Text style={styles.modalSectionLabel}>ASSIGN TECHNICIAN</Text>
                <View style={styles.modalPillsRow}>
                  {TECHNICIANS.map((tech) => (
                    <TouchableOpacity
                      key={tech}
                      style={[styles.modalPill, editTech === tech && styles.modalPillActive]}
                      onPress={() => setEditTech(tech)}
                    >
                      <Text style={[styles.modalPillText, editTech === tech && styles.modalPillTextActive]}>
                        👨‍🔧 {tech}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {/* 5. Service Notes */}
                <Text style={styles.modalSectionLabel}>SERVICE NOTES & ACTIONS PERFORMED</Text>
                <TextInput
                  style={[styles.modalInput, { height: 75, textAlignVertical: 'top' }]}
                  placeholder="Record inspection results, pressure adjusted, patch applied..."
                  placeholderTextColor={Colors.textMuted}
                  multiline
                  value={editServiceNotes}
                  onChangeText={setEditServiceNotes}
                />

                {/* 6. Confirm Damage Cause */}
                <Text style={styles.modalSectionLabel}>CONFIRMED TYRE DAMAGE CAUSE (OPTIONAL)</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="e.g. Confirmed bead impact fracture from sharp pothole edge"
                  placeholderTextColor={Colors.textMuted}
                  value={editConfirmedCause}
                  onChangeText={setEditConfirmedCause}
                />

                {/* 7. Recommend Road Inspection */}
                <TouchableOpacity
                  style={styles.checkRow}
                  onPress={() => setEditRoadInspection(!editRoadInspection)}
                >
                  <View style={[styles.checkBox, editRoadInspection && styles.checkBoxChecked]}>
                    {editRoadInspection ? <Text style={styles.checkMark}>✓</Text> : null}
                  </View>
                  <Text style={styles.checkLabel}>
                    Recommend Road Surface Grading / Civil Inspection for "{activeReport.roadLocation}"
                  </Text>
                </TouchableOpacity>

                {/* Save Button */}
                <TouchableOpacity
                  style={[styles.modalSaveBtn, savingAction && { opacity: 0.6 }]}
                  onPress={handleSaveAction}
                  disabled={savingAction}
                >
                  {savingAction ? (
                    <ActivityIndicator color={Colors.black} />
                  ) : (
                    <Text style={styles.modalSaveText}>SAVE & UPDATE FIREBASE</Text>
                  )}
                </TouchableOpacity>
              </ScrollView>
            </View>
          </View>
        </Modal>
      )}

      {/* Photo Enlarge Modal */}
      {photoModalUrl && (
        <Modal
          visible={Boolean(photoModalUrl)}
          transparent
          animationType="fade"
          onRequestClose={() => setPhotoModalUrl(null)}
        >
          <View style={styles.photoModalOverlay}>
            <View style={styles.photoModalHeader}>
              <Text style={styles.photoModalTitle}>Uploaded Inspection Photo</Text>
              <TouchableOpacity onPress={() => setPhotoModalUrl(null)} style={styles.modalCloseBtn}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <Image
              source={{ uri: photoModalUrl }}
              style={styles.photoModalImage}
              resizeMode="contain"
            />
          </View>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  loadingText: { color: Colors.textSecondary, marginTop: 10, fontSize: 13 },
  header: {
    padding: 16,
    paddingBottom: 8,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceLight,
  },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  screenTag: { color: Colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1.2 },
  title: { color: Colors.text, fontSize: 20, fontWeight: '800', marginTop: 2 },
  newReportBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  newReportBtnText: { color: Colors.black, fontWeight: '800', fontSize: 12 },
  urgentBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#7F1D1D',
    borderWidth: 1,
    borderColor: Colors.critical,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    gap: 10,
  },
  urgentBannerIcon: { fontSize: 24 },
  urgentBannerTitle: { color: '#FECACA', fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
  urgentBannerSub: { color: '#FEE2E2', fontSize: 11, marginTop: 2 },
  kpiRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  kpiNum: { color: Colors.text, fontSize: 16, fontWeight: '900' },
  kpiLabel: { color: Colors.textMuted, fontSize: 9, fontWeight: '700', marginTop: 2 },
  searchInput: {
    backgroundColor: Colors.background,
    color: Colors.text,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    fontSize: 12,
    marginBottom: 10,
  },
  tabsScroll: { flexDirection: 'row', marginBottom: 8 },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: Colors.background,
    marginRight: 6,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  tabBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  tabBtnText: { color: Colors.textSecondary, fontSize: 11, fontWeight: '600' },
  tabBtnTextActive: { color: Colors.primary, fontWeight: '800' },
  statusTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 4 },
  statusTabBtn: {
    flex: 1,
    paddingVertical: 6,
    alignItems: 'center',
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  statusTabBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '18' },
  statusTabText: { color: Colors.textMuted, fontSize: 11, fontWeight: '700' },
  statusTabTextActive: { color: Colors.primary, fontWeight: '800' },
  listContent: { padding: 14, paddingBottom: 36 },
  reportCard: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  reportCardCritical: {
    borderColor: Colors.critical,
    borderWidth: 1.5,
    backgroundColor: '#1E1418',
  },
  reportCardHigh: {
    borderColor: Colors.warning,
    borderWidth: 1.2,
  },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  cardHeaderLeft: { flex: 1, marginRight: 10 },
  dumperTitle: { color: Colors.text, fontSize: 16, fontWeight: '800' },
  locationTitle: { color: Colors.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 2 },
  badgesCol: { alignItems: 'flex-end', gap: 4 },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
  },
  priorityBadgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.5 },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusBadgeText: { fontSize: 9, fontWeight: '800' },
  tagBar: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  conditionTag: {
    backgroundColor: Colors.background,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  tyreTag: {
    backgroundColor: Colors.background,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  pressureTag: {
    backgroundColor: Colors.background,
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  tagText: { color: Colors.textMuted, fontSize: 11 },
  tagHighlight: { color: Colors.text, fontWeight: '700' },
  repeatBadge: {
    backgroundColor: '#78350F',
    borderColor: '#D97706',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginBottom: 10,
  },
  repeatBadgeText: { color: '#FEF3C7', fontSize: 11, fontWeight: '800' },
  causeSection: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  causeLabel: { color: Colors.warning, fontSize: 9, fontWeight: '800', letterSpacing: 0.5, marginBottom: 4 },
  causeText: { color: Colors.textSecondary, fontSize: 12, lineHeight: 17 },
  damageRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  damageLabel: { color: Colors.textMuted, fontSize: 12 },
  damageVal: { color: Colors.text, fontSize: 12, fontWeight: '800' },
  serviceNotesBox: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#38BDF8',
    marginBottom: 10,
  },
  notesLabel: { color: '#38BDF8', fontSize: 10, fontWeight: '800', marginBottom: 3 },
  notesText: { color: Colors.text, fontSize: 12, lineHeight: 16 },
  techText: { color: Colors.textMuted, fontSize: 10, marginTop: 4, fontStyle: 'italic' },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.surfaceLight,
  },
  photoThumbContainer: {
    width: 44,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: Colors.black,
  },
  photoThumb: { width: '100%', height: '100%' },
  photoZoomBadge: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
  },
  photoZoomText: { color: Colors.text, fontSize: 8, fontWeight: '800' },
  noPhotoTag: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noPhotoTagText: { color: Colors.textMuted, fontSize: 8 },
  metaInfo: { flex: 1, marginLeft: 10 },
  metaReportedBy: { color: Colors.text, fontSize: 11, fontWeight: '600' },
  metaTimestamp: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  actionBtn: {
    backgroundColor: Colors.primary,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  actionBtnCritical: { backgroundColor: Colors.critical },
  actionBtnText: { color: Colors.black, fontSize: 11, fontWeight: '800' },
  emptyCard: { padding: 40, alignItems: 'center' },
  emptyIcon: { fontSize: 44, marginBottom: 12 },
  emptyTitle: { color: Colors.text, fontSize: 16, fontWeight: '800' },
  emptySub: { color: Colors.textMuted, fontSize: 12, marginTop: 4, textAlign: 'center' },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    padding: 18,
  },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTag: { color: Colors.primary, fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  modalTitle: { color: Colors.text, fontSize: 18, fontWeight: '800', marginTop: 2 },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: { color: Colors.text, fontSize: 14, fontWeight: '800' },
  modalBody: { marginBottom: 20 },
  modalSectionLabel: { color: Colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginTop: 12, marginBottom: 6 },
  modalPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modalPill: {
    flex: 1,
    minWidth: '28%',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    alignItems: 'center',
  },
  modalPillActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  modalPillText: { color: Colors.textSecondary, fontSize: 11, fontWeight: '700' },
  modalPillTextActive: { color: Colors.primary, fontWeight: '800' },
  modalChipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modalTaskChip: {
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  modalTaskChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  modalTaskText: { color: Colors.textSecondary, fontSize: 11 },
  modalTaskTextActive: { color: Colors.primary, fontWeight: '800' },
  modalInput: {
    backgroundColor: Colors.background,
    color: Colors.text,
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    fontSize: 12,
  },
  checkRow: { flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 10 },
  checkBox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: Colors.textMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkBoxChecked: { borderColor: Colors.primary, backgroundColor: Colors.primary },
  checkMark: { color: Colors.black, fontSize: 12, fontWeight: '900' },
  checkLabel: { color: Colors.textSecondary, fontSize: 12, flex: 1, lineHeight: 16 },
  modalSaveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 10,
  },
  modalSaveText: { color: Colors.black, fontSize: 13, fontWeight: '900' },

  // Photo Modal Styles
  photoModalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', padding: 16 },
  photoModalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  photoModalTitle: { color: Colors.text, fontSize: 16, fontWeight: '800' },
  photoModalImage: { width: '100%', height: '70%' },
});
