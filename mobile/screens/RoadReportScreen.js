// screens/RoadReportScreen.js
// Operator Road Condition Reporting Screen per Prompt Section 1

import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, ActivityIndicator, Alert, Image, Platform
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { getAllDumpers } from '../services/dumperService';
import { submitRoadReport } from '../services/roadReportService';
import { useAuth } from '../utils/authContext';
import Colors from '../constants/colors';

const ROAD_CONDITIONS = [
  { id: 'Good', label: 'Good', icon: '🟢', desc: 'Smooth & paved' },
  { id: 'Rough', label: 'Rough', icon: '🪨', desc: 'Corrugated / washboard' },
  { id: 'Potholes', label: 'Potholes', icon: '🕳️', desc: 'Cratered & impact hits' },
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

// Presets for quick offline / demo testing
const SAMPLE_PHOTOS = {
  pothole: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180"><rect width="300" height="180" fill="%231e293b"/><ellipse cx="140" cy="110" rx="70" ry="28" fill="%230f172a"/><circle cx="210" cy="70" r="40" fill="%23334155" stroke="%23f97316" stroke-width="4"/><text x="15" y="30" fill="%23f8fafc" font-size="12" font-family="sans-serif">POTHOLE IMPACT PINCH</text></svg>',
  rock: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180"><rect width="300" height="180" fill="%231e293b"/><polygon points="40,140 80,70 130,150" fill="%23475569"/><polygon points="120,150 170,60 220,160" fill="%2364748b"/><text x="15" y="30" fill="%23f8fafc" font-size="12" font-family="sans-serif">SHARP BLAST ROCK CUT</text></svg>',
  mud: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="180" viewBox="0 0 300 180"><rect width="300" height="180" fill="%231e293b"/><path d="M0 110 Q80 70 160 120 T300 100 L300 180 L0 180 Z" fill="%23422006"/><text x="15" y="30" fill="%23f8fafc" font-size="12" font-family="sans-serif">MUD RUT WHEEL SLIP</text></svg>',
};

export default function RoadReportScreen({ navigation, route }) {
  const { user } = useAuth();

  // Form State
  const [dumpers, setDumpers] = useState([]);
  const [dumperId, setDumperId] = useState(user?.assignedDumper || route.params?.dumperId || 'D-101');
  const [roadLocation, setRoadLocation] = useState(route.params?.roadLocation || '');
  const [roadCondition, setRoadCondition] = useState('Potholes');
  const [tyrePosition, setTyrePosition] = useState(route.params?.position || 'Front Left');
  const [tyreDamageObserved, setTyreDamageObserved] = useState('Cut');
  const [tyrePressure, setTyrePressure] = useState('85');
  const [tyreCondition, setTyreCondition] = useState('Warning');
  const [photoUri, setPhotoUri] = useState(SAMPLE_PHOTOS.pothole);
  const [photoName, setPhotoName] = useState('Sample Pothole Cut');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [reportTime, setReportTime] = useState(new Date().toISOString());

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedReport, setSubmittedReport] = useState(null);

  // Load available dumpers
  useEffect(() => {
    const fetchDumpers = async () => {
      try {
        setLoading(true);
        const res = await getAllDumpers();
        const list = res.data || [];
        setDumpers(list);
        if (!dumperId && list.length > 0) {
          setDumperId(list[0].id || list[0].dumperId);
        }
      } catch (e) {
        console.warn('Could not load dumpers list:', e.message);
      } finally {
        setLoading(false);
      }
    };
    fetchDumpers();
  }, []);

  // Update report time when opened
  useEffect(() => {
    setReportTime(new Date().toISOString());
  }, []);

  // Handle Photo Picker
  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Needed', 'Camera roll permission is required to upload photos.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.6,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setPhotoUri(uri);
        setPhotoName('Captured Road / Tyre Photo');
      }
    } catch (e) {
      Alert.alert('Error', 'Unable to pick photo: ' + e.message);
    }
  };

  const takePhoto = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Needed', 'Camera permission is required to capture photos.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        quality: 0.6,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        const uri = asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri;
        setPhotoUri(uri);
        setPhotoName('Camera Photo');
      }
    } catch (e) {
      Alert.alert('Error', 'Unable to launch camera: ' + e.message);
    }
  };

  const selectSamplePhoto = (type) => {
    setPhotoUri(SAMPLE_PHOTOS[type]);
    setPhotoName(`Sample ${type.toUpperCase()} Damage`);
  };

  // Form Submission
  const handleSubmit = async () => {
    if (!dumperId) {
      Alert.alert('Validation Error', 'Please select a Dumper ID.');
      return;
    }
    if (!roadLocation.trim()) {
      Alert.alert('Validation Error', 'Please enter or select a road location or route name.');
      return;
    }
    if (!roadCondition) {
      Alert.alert('Validation Error', 'Please select a road condition.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        dumperId,
        roadLocation: roadLocation.trim(),
        roadCondition,
        tyrePosition,
        tyreDamageObserved,
        tyrePressure: tyrePressure ? parseFloat(tyrePressure) : null,
        tyreCondition,
        photoUrl: photoUri,
        reportedAt: reportTime,
        operatorName: user?.name || 'Operator',
        operatorEmail: user?.email || '',
        additionalNotes,
      };

      const response = await submitRoadReport(payload);
      setSubmittedReport(response.data);
    } catch (error) {
      console.error('Submit report error:', error);
      Alert.alert(
        'Submission Failed',
        error.response?.data?.message || error.message || 'Unable to submit road condition report. Please check server.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Render Success Screen
  if (submittedReport) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.successContainer}>
        <View style={styles.successCard}>
          <Text style={styles.successBadgeIcon}>🚨</Text>
          <Text style={styles.successTitle}>Road Condition Report Submitted!</Text>
          <Text style={styles.successSubtitle}>
            Report #{submittedReport.id?.substring(0, 8)} saved to Firebase Firestore.
          </Text>

          <View style={styles.priorityBox}>
            <Text style={styles.priorityLabel}>INITIAL PRIORITY</Text>
            <Text style={[styles.priorityValue, {
              color: submittedReport.priority === 'Critical' ? Colors.critical :
                     submittedReport.priority === 'High' ? Colors.warning :
                     submittedReport.priority === 'Medium' ? '#EAB308' : Colors.good
            }]}>
              {submittedReport.priority}
            </Text>
          </View>

          {/* Repeat Route Warning */}
          {submittedReport.recommendRoadInspection && (
            <View style={styles.repeatWarningBox}>
              <Text style={styles.repeatWarningTitle}>⚠️ MULTIPLE REPORTS ON THIS ROUTE</Text>
              <Text style={styles.repeatWarningText}>
                {submittedReport.roadInspectionRecommendation ||
                  `Route "${submittedReport.roadLocation}" has ${submittedReport.routeIncidentCount} reports. Maintenance road inspection recommended.`}
              </Text>
            </View>
          )}

          {/* Possible Cause */}
          <View style={styles.infoBox}>
            <Text style={styles.infoBoxLabel}>POSSIBLE CAUSE (UNCONFIRMED)</Text>
            <Text style={styles.infoBoxText}>{submittedReport.possibleCause}</Text>
            <Text style={styles.infoBoxNote}>
              * Subject to confirmation upon physical inspection by maintenance team.
            </Text>
          </View>

          {/* Report Summary Details */}
          <View style={styles.summaryList}>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Dumper ID:</Text>
              <Text style={styles.summaryVal}>{submittedReport.dumperId}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Route Location:</Text>
              <Text style={styles.summaryVal}>{submittedReport.roadLocation}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Condition:</Text>
              <Text style={styles.summaryVal}>{submittedReport.roadCondition}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Affected Tyre:</Text>
              <Text style={styles.summaryVal}>{submittedReport.tyrePosition}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Damage Observed:</Text>
              <Text style={styles.summaryVal}>{submittedReport.tyreDamageObserved}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryKey}>Maintenance Status:</Text>
              <Text style={[styles.summaryVal, { color: Colors.warning }]}>
                {submittedReport.maintenanceStatus}
              </Text>
            </View>
          </View>

          <Text style={styles.alertNotifiedText}>
            🔔 Maintenance team alert has been triggered automatically.
          </Text>

          <View style={styles.successActions}>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => navigation.navigate('RoadAlerts')}
            >
              <Text style={styles.primaryBtnText}>VIEW IN ROAD ALERTS →</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                setSubmittedReport(null);
                setRoadLocation('');
                setAdditionalNotes('');
              }}
            >
              <Text style={styles.secondaryBtnText}>SUBMIT ANOTHER REPORT</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.screenTag}>OPERATOR REPORTING</Text>
        <Text style={styles.title}>Road Condition Report</Text>
        <Text style={styles.subtitle}>
          Report hazardous road surfaces, pothole strikes, and tyre damage directly to maintenance.
        </Text>
      </View>

      {/* 1. Dumper ID */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>1. Dumper ID</Text>
        <Text style={styles.fieldHint}>Select the operating vehicle reporting the incident:</Text>
        <View style={styles.chipRow}>
          {(dumpers.length > 0 ? dumpers : [{ id: 'D-101' }, { id: 'D-102' }, { id: 'D-103' }]).map((d) => {
            const id = d.id || d.dumperId;
            const isSelected = dumperId === id;
            return (
              <TouchableOpacity
                key={id}
                style={[styles.dumperChip, isSelected && styles.dumperChipSelected]}
                onPress={() => setDumperId(id)}
              >
                <Text style={[styles.dumperChipText, isSelected && styles.dumperChipTextSelected]}>
                  🚛 {id}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 2. Road Location / Route Name */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>2. Road Location or Route Name</Text>
        <TextInput
          style={styles.input}
          placeholder="e.g. Main Haul Road Sector 4, Quarry Access..."
          placeholderTextColor={Colors.textMuted}
          value={roadLocation}
          onChangeText={setRoadLocation}
        />
        <Text style={styles.quickLabel}>QUICK SELECT KNOWN ROUTES:</Text>
        <View style={styles.quickRoutesRow}>
          {QUICK_ROUTES.map((route) => (
            <TouchableOpacity
              key={route}
              style={[styles.routePill, roadLocation === route && styles.routePillSelected]}
              onPress={() => setRoadLocation(route)}
            >
              <Text style={[styles.routePillText, roadLocation === route && styles.routePillTextSelected]}>
                📍 {route}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* 3. Road Condition */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>3. Reported Road Condition</Text>
        <Text style={styles.fieldHint}>Select the surface condition encountered by the dumper:</Text>
        <View style={styles.conditionsGrid}>
          {ROAD_CONDITIONS.map((cond) => {
            const isSelected = roadCondition === cond.id;
            return (
              <TouchableOpacity
                key={cond.id}
                style={[styles.conditionCard, isSelected && styles.conditionCardSelected]}
                onPress={() => setRoadCondition(cond.id)}
              >
                <Text style={styles.conditionIcon}>{cond.icon}</Text>
                <Text style={[styles.conditionName, isSelected && styles.conditionNameSelected]}>
                  {cond.label}
                </Text>
                <Text style={styles.conditionDesc}>{cond.desc}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 4. Tyre Position Affected */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>4. Tyre Position Affected</Text>
        <Text style={styles.fieldHint}>Select the specific wheel position impacted:</Text>
        <View style={styles.positionsRow}>
          {TYRE_POSITIONS.map((pos) => {
            const isSelected = tyrePosition === pos.id;
            return (
              <TouchableOpacity
                key={pos.id}
                style={[styles.positionBtn, isSelected && styles.positionBtnSelected]}
                onPress={() => setTyrePosition(pos.id)}
              >
                <Text style={[styles.positionShort, isSelected && styles.positionShortSelected]}>
                  {pos.short}
                </Text>
                <Text style={[styles.positionLabel, isSelected && styles.positionLabelSelected]}>
                  {pos.id}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 5. Tyre Damage Observed */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>5. Tyre Damage Observed</Text>
        <View style={styles.chipRow}>
          {DAMAGE_TYPES.map((dmg) => {
            const isSelected = tyreDamageObserved === dmg;
            return (
              <TouchableOpacity
                key={dmg}
                style={[
                  styles.chip,
                  isSelected && styles.chipSelected,
                  isSelected && dmg !== 'None' && { borderColor: Colors.critical, backgroundColor: Colors.critical + '20' }
                ]}
                onPress={() => setTyreDamageObserved(dmg)}
              >
                <Text style={[
                  styles.chipText,
                  isSelected && styles.chipTextSelected,
                  isSelected && dmg !== 'None' && { color: Colors.critical }
                ]}>
                  {dmg === 'None' ? '🛡️ None' : `⚠️ ${dmg}`}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 6. Tyre Pressure and Condition */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>6. Tyre Pressure & Condition</Text>
        <View style={styles.pressureRow}>
          <View style={{ flex: 1, marginRight: 12 }}>
            <Text style={styles.inputLabel}>PRESSURE (PSI)</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. 85"
              placeholderTextColor={Colors.textMuted}
              keyboardType="numeric"
              value={tyrePressure}
              onChangeText={setTyrePressure}
            />
          </View>

          <View style={{ flex: 1.4 }}>
            <Text style={styles.inputLabel}>CURRENT CONDITION</Text>
            <View style={styles.conditionPillsRow}>
              {['Good', 'Warning', 'Critical'].map((st) => {
                const isSelected = tyreCondition === st;
                const color = st === 'Good' ? Colors.good : st === 'Warning' ? Colors.warning : Colors.critical;
                return (
                  <TouchableOpacity
                    key={st}
                    style={[
                      styles.condPill,
                      isSelected && { borderColor: color, backgroundColor: color + '22' }
                    ]}
                    onPress={() => setTyreCondition(st)}
                  >
                    <Text style={[styles.condPillText, isSelected && { color, fontWeight: '800' }]}>
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>
      </View>

      {/* 7. Photo Upload */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>7. Photo Upload of Road / Tyre</Text>
        <Text style={styles.fieldHint}>Upload real camera photos or choose a test preset:</Text>

        <View style={styles.photoActionsRow}>
          <TouchableOpacity style={styles.photoActionBtn} onPress={takePhoto}>
            <Text style={styles.photoActionText}>📷 Camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.photoActionBtn} onPress={pickImage}>
            <Text style={styles.photoActionText}>🖼️ Gallery</Text>
          </TouchableOpacity>
        </View>

        {/* Demo Preset Buttons for immediate testing */}
        <Text style={styles.quickLabel}>SAMPLE DEFECT PHOTOS (DEMO / SIMULATOR):</Text>
        <View style={styles.presetRow}>
          <TouchableOpacity style={styles.presetBtn} onPress={() => selectSamplePhoto('pothole')}>
            <Text style={styles.presetBtnText}>🕳️ Pothole Damage</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.presetBtn} onPress={() => selectSamplePhoto('rock')}>
            <Text style={styles.presetBtnText}>⛰️ Sharp Rock Cut</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.presetBtn} onPress={() => selectSamplePhoto('mud')}>
            <Text style={styles.presetBtnText}>💧 Mud Rut Slip</Text>
          </TouchableOpacity>
        </View>

        {/* Photo Preview */}
        {photoUri ? (
          <View style={styles.previewContainer}>
            <Image
              source={{ uri: photoUri }}
              style={styles.previewImage}
              resizeMode="cover"
            />
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>{photoName || 'Attached Photo'}</Text>
            </View>
            <TouchableOpacity style={styles.removePhotoBtn} onPress={() => setPhotoUri(null)}>
              <Text style={styles.removePhotoText}>✕ Remove</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.noPhotoBox}>
            <Text style={styles.noPhotoText}>No photo attached yet.</Text>
          </View>
        )}
      </View>

      {/* 8. Additional Notes & Report Date/Time */}
      <View style={styles.card}>
        <Text style={styles.cardSectionTitle}>8. Date, Time & Driver Notes</Text>
        <View style={styles.dateTimeBox}>
          <Text style={styles.dateTimeLabel}>REPORT TIMESTAMP:</Text>
          <Text style={styles.dateTimeValue}>
            📅 {new Date(reportTime).toLocaleDateString()}  ⏰ {new Date(reportTime).toLocaleTimeString()}
          </Text>
        </View>

        <Text style={[styles.inputLabel, { marginTop: 12 }]}>OPERATOR NOTES (OPTIONAL)</Text>
        <TextInput
          style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
          placeholder="Describe road hazard, sound, vibration, or impact details..."
          placeholderTextColor={Colors.textMuted}
          multiline
          numberOfLines={3}
          value={additionalNotes}
          onChangeText={setAdditionalNotes}
        />
      </View>

      {/* Submit Button */}
      <TouchableOpacity
        style={[styles.submitBtn, submitting && styles.btnDisabled]}
        onPress={handleSubmit}
        disabled={submitting}
      >
        {submitting ? (
          <ActivityIndicator color={Colors.black} />
        ) : (
          <Text style={styles.submitBtnText}>🚨 SUBMIT ROAD CONDITION REPORT</Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footerNotice}>
        * Road conditions are recorded as reported data. Maintenance team will be alerted immediately.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 40 },
  header: { marginBottom: 16 },
  screenTag: { color: Colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 1.2, marginBottom: 4 },
  title: { color: Colors.text, fontSize: 24, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 18 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  cardSectionTitle: { color: Colors.text, fontSize: 16, fontWeight: '800', marginBottom: 6 },
  fieldHint: { color: Colors.textMuted, fontSize: 12, marginBottom: 12 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dumperChip: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  dumperChipSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '22',
  },
  dumperChipText: { color: Colors.textSecondary, fontSize: 13, fontWeight: '700' },
  dumperChipTextSelected: { color: Colors.primary, fontWeight: '800' },
  input: {
    backgroundColor: Colors.background,
    color: Colors.text,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    fontSize: 14,
  },
  quickLabel: { color: Colors.textMuted, fontSize: 11, fontWeight: '800', marginTop: 12, marginBottom: 6, letterSpacing: 0.5 },
  quickRoutesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  routePill: {
    backgroundColor: Colors.background,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  routePillSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '22',
  },
  routePillText: { color: Colors.textSecondary, fontSize: 11 },
  routePillTextSelected: { color: Colors.primary, fontWeight: '700' },
  conditionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  conditionCard: {
    width: '48%',
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  conditionCardSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '18',
  },
  conditionIcon: { fontSize: 24, marginBottom: 4 },
  conditionName: { color: Colors.text, fontSize: 14, fontWeight: '800' },
  conditionNameSelected: { color: Colors.primary },
  conditionDesc: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  positionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  positionBtn: {
    width: '30.5%',
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  positionBtnSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '22',
  },
  positionShort: { color: Colors.text, fontSize: 15, fontWeight: '800' },
  positionShortSelected: { color: Colors.primary },
  positionLabel: { color: Colors.textMuted, fontSize: 10, marginTop: 2 },
  positionLabelSelected: { color: Colors.primary },
  chip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  chipSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primary + '22',
  },
  chipText: { color: Colors.textSecondary, fontSize: 12 },
  chipTextSelected: { color: Colors.primary, fontWeight: '700' },
  pressureRow: { flexDirection: 'row', alignItems: 'center' },
  inputLabel: { color: Colors.textMuted, fontSize: 10, fontWeight: '800', marginBottom: 6, letterSpacing: 0.5 },
  conditionPillsRow: { flexDirection: 'row', gap: 6 },
  condPill: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 8,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    alignItems: 'center',
  },
  condPillText: { color: Colors.textMuted, fontSize: 11, fontWeight: '700' },
  photoActionsRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
  photoActionBtn: {
    flex: 1,
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.primary + '66',
  },
  photoActionText: { color: Colors.primary, fontWeight: '700', fontSize: 13 },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 12 },
  presetBtn: {
    backgroundColor: Colors.background,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  presetBtnText: { color: Colors.textSecondary, fontSize: 11 },
  previewContainer: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
    position: 'relative',
    backgroundColor: Colors.black,
  },
  previewImage: { width: '100%', height: 160 },
  previewBadge: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    backgroundColor: 'rgba(0,0,0,0.7)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  previewBadgeText: { color: Colors.text, fontSize: 11, fontWeight: '600' },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  removePhotoText: { color: Colors.text, fontSize: 11, fontWeight: '700' },
  noPhotoBox: {
    backgroundColor: Colors.background,
    padding: 16,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.surfaceLight,
  },
  noPhotoText: { color: Colors.textMuted, fontSize: 12 },
  dateTimeBox: {
    backgroundColor: Colors.background,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  dateTimeLabel: { color: Colors.textMuted, fontSize: 10, fontWeight: '800', letterSpacing: 0.5 },
  dateTimeValue: { color: Colors.text, fontSize: 13, fontWeight: '700', marginTop: 3 },
  submitBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  btnDisabled: { opacity: 0.6 },
  submitBtnText: { color: Colors.black, fontSize: 14, fontWeight: '900', letterSpacing: 0.5 },
  footerNotice: { color: Colors.textMuted, fontSize: 11, textAlign: 'center', marginTop: 12, lineHeight: 16 },

  // Success Screen Styles
  successContainer: { padding: 20, justifyContent: 'center' },
  successCard: {
    backgroundColor: Colors.surface,
    borderRadius: 18,
    padding: 22,
    borderWidth: 1,
    borderColor: Colors.good + '66',
  },
  successBadgeIcon: { fontSize: 44, textAlign: 'center', marginBottom: 10 },
  successTitle: { color: Colors.text, fontSize: 21, fontWeight: '800', textAlign: 'center' },
  successSubtitle: { color: Colors.textMuted, fontSize: 12, textAlign: 'center', marginTop: 4, marginBottom: 18 },
  priorityBox: {
    backgroundColor: Colors.background,
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  priorityLabel: { color: Colors.textMuted, fontSize: 11, fontWeight: '800', letterSpacing: 0.5 },
  priorityValue: { fontSize: 20, fontWeight: '900', marginTop: 2 },
  repeatWarningBox: {
    backgroundColor: '#7C2D12',
    borderColor: '#F97316',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  repeatWarningTitle: { color: '#FED7AA', fontSize: 12, fontWeight: '900', marginBottom: 4 },
  repeatWarningText: { color: '#FFEDD5', fontSize: 12, lineHeight: 17 },
  infoBox: {
    backgroundColor: Colors.background,
    borderRadius: 12,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  infoBoxLabel: { color: Colors.warning, fontSize: 10, fontWeight: '800', letterSpacing: 0.5, marginBottom: 4 },
  infoBoxText: { color: Colors.text, fontSize: 13, lineHeight: 19 },
  infoBoxNote: { color: Colors.textMuted, fontSize: 11, marginTop: 6, fontStyle: 'italic' },
  summaryList: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceLight,
  },
  summaryKey: { color: Colors.textMuted, fontSize: 12 },
  summaryVal: { color: Colors.text, fontSize: 12, fontWeight: '700' },
  alertNotifiedText: { color: Colors.primary, fontSize: 12, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  successActions: { gap: 10 },
  primaryBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryBtnText: { color: Colors.black, fontSize: 13, fontWeight: '800' },
  secondaryBtn: {
    backgroundColor: Colors.background,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.surfaceLight,
  },
  secondaryBtnText: { color: Colors.textSecondary, fontSize: 12, fontWeight: '700' },
});
