import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { getAllDumpers } from '../services/dumperService';
import { getRoadConditions, saveRoadCondition } from '../services/monitoringService';
import { useAuth } from '../utils/authContext';
import Colors from '../constants/colors';

const ROAD_CONDITIONS = [
  'Rocky and sharp-stone terrain',
  'Rough and uneven terrain',
  'Muddy and soft ground',
  'Sandy terrain',
  'Wet and slippery surfaces',
  'Hard-packed mine roads',
  'Smooth paved roads',
];
const LOAD_CATEGORIES = ['Light', 'Typical', 'High', 'Overload'];

const Field = ({ label, value, onChangeText, placeholder }) => (
  <>
    <Text style={styles.label}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={Colors.textMuted}
    />
  </>
);

const Options = ({ label, options, selected, onSelect }) => (
  <View>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.options}>
      {options.map((option) => (
        <TouchableOpacity
          key={option}
          style={[styles.option, selected === option && styles.optionSelected]}
          onPress={() => onSelect(option)}
        >
          <Text style={[styles.optionText, selected === option && styles.optionTextSelected]}>{option}</Text>
        </TouchableOpacity>
      ))}
    </View>
  </View>
);

export default function RoadConditionScreen({ route }) {
  const { user } = useAuth();
  const [dumpers, setDumpers] = useState([]);
  const [dumperId, setDumperId] = useState(user?.assignedDumper || route.params?.dumperId || '');
  const [roadCondition, setRoadCondition] = useState('');
  const [dumperType, setDumperType] = useState('');
  const [loadCategory, setLoadCategory] = useState('');
  const [operatingEnvironment, setOperatingEnvironment] = useState('');
  const [intendedUsage, setIntendedUsage] = useState('');
  const [history, setHistory] = useState([]);
  const [recommendation, setRecommendation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectDumper = async (id) => {
    setDumperId(id);
    setRecommendation(null);
    const dumper = dumpers.find(item => item.id === id);
    if (dumper?.model) setDumperType(dumper.model);
    setError('');
    try {
      const response = await getRoadConditions(id);
      setHistory(response.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load road-condition history.');
    }
  };

  const loadData = async () => {
    setError('');
    try {
      const [dumperResponse, historyResponse] = await Promise.all([
        getAllDumpers(),
        getRoadConditions(user?.assignedDumper || undefined),
      ]);
      const availableDumpers = (dumperResponse.data || []).filter(
        dumper => !user?.assignedDumper || dumper.id === user.assignedDumper,
      );
      setDumpers(availableDumpers);
      const currentId = user?.assignedDumper || dumperId || availableDumpers[0]?.id;
      if (currentId) {
        setDumperId(currentId);
        if (!dumperType) {
          const currentDumper = availableDumpers.find(item => item.id === currentId);
          if (currentDumper?.model) setDumperType(currentDumper.model);
        }
      }
      setHistory((historyResponse.data || []).filter(item => !currentId || item.dumperId === currentId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to load dumper and road history data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);
  const [selectedTyreId, setSelectedTyreId] = useState(route.params?.tyreId || '');

  useEffect(() => {
    if (route.params?.tyreId) setSelectedTyreId(route.params.tyreId);
  }, [route.params?.tyreId]);

  const submit = async () => {
    if (!dumperId || !roadCondition) {
      setError('Select a dumper and road condition before requesting a recommendation.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const response = await saveRoadCondition({
        dumperId,
        ...(selectedTyreId ? { tyreId: selectedTyreId } : {}),
        roadCondition,
        dumperType: dumperType.trim(),
        loadCategory,
        operatingEnvironment: operatingEnvironment.trim(),
        intendedUsage: intendedUsage.trim(),
      });
      setRecommendation(response.data);
      await loadData();
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Unable to save road condition and recommendation.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <View style={styles.center}><ActivityIndicator color={Colors.primary} /><Text style={styles.bodyText}>Loading dumpers...</Text></View>;
  }

  const result = recommendation?.recommendation;
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Road & Tyre Guidance</Text>
      <Text style={styles.subtitle}>General category guidance only; not a product fitment approval.</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Operating conditions</Text>
        <Options
          label="DUMPER"
          options={dumpers.map((dumper) => dumper.id)}
          selected={dumperId}
          onSelect={selectDumper}
        />
        {dumpers.length === 0 ? <Text style={styles.error}>No dumpers are available. Add a dumper before recording road conditions.</Text> : null}
        <Options
          label="ROAD / GROUND CONDITION"
          options={ROAD_CONDITIONS}
          selected={roadCondition}
          onSelect={value => { setRoadCondition(value); setRecommendation(null); }}
        />
        <Field label="TYRE ID (optional)" value={selectedTyreId} onChangeText={value => { setSelectedTyreId(value); setRecommendation(null); }} placeholder="Select or enter tyre ID" />
        <Field label="DUMPER TYPE (if known)" value={dumperType} onChangeText={value => { setDumperType(value); setRecommendation(null); }} placeholder="e.g. off-highway haul dumper" />
        <Options
          label="VEHICLE LOAD CATEGORY (if known)"
          options={LOAD_CATEGORIES}
          selected={loadCategory}
          onSelect={value => { setLoadCategory(value); setRecommendation(null); }}
        />
        <Field label="OPERATING ENVIRONMENT (if known)" value={operatingEnvironment} onChangeText={value => { setOperatingEnvironment(value); setRecommendation(null); }} placeholder="e.g. open-pit mine" />
        <Field label="INTENDED USAGE (if known)" value={intendedUsage} onChangeText={value => { setIntendedUsage(value); setRecommendation(null); }} placeholder="e.g. loaded haulage" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TouchableOpacity style={[styles.button, saving && styles.disabled]} onPress={submit} disabled={saving}>
          {saving ? <ActivityIndicator color={Colors.black} /> : <Text style={styles.buttonText}>SAVE CONDITION & GET GUIDANCE</Text>}
        </TouchableOpacity>
      </View>

      {result && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Recommendation</Text>
          <Text style={styles.resultStatus}>{result.status}</Text>
          <Text style={styles.label}>SELECTED SURFACE</Text><Text style={styles.bodyText}>{result.selectedRoadCondition}</Text>
          <Text style={styles.label}>GENERAL TYRE CATEGORY</Text><Text style={styles.bodyText}>{result.recommendedTyreCategory || 'More information required'}</Text>
          {result.recommendedTreadCharacteristics ? <><Text style={styles.label}>TREAD CHARACTERISTICS</Text><Text style={styles.bodyText}>{result.recommendedTreadCharacteristics}</Text></> : null}
          {result.mainReason ? <><Text style={styles.label}>WHY</Text><Text style={styles.bodyText}>{result.mainReason}</Text></> : null}
          {(result.potentialRisks || []).map((item) => <Text key={item} style={styles.bullet}>• {item}</Text>)}
          <Text style={styles.label}>INSPECTION POINTS</Text>
          {(result.importantInspectionPoints || []).map((item) => <Text key={item} style={styles.bullet}>• {item}</Text>)}
          <Text style={styles.label}>CONFIDENCE</Text><Text style={styles.bodyText}>{result.confidence || 'Insufficient information'}</Text>
          {(result.missingInformation || []).map((item) => <Text key={item} style={styles.bullet}>• Add {item} for a more complete assessment.</Text>)}
          <Text style={styles.notice}>{result.verificationNote || result.note}</Text>
        </View>
      )}

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Road-condition & recommendation history</Text>
        {history.length === 0
          ? <Text style={styles.bodyText}>No road-condition history recorded.</Text>
          : history.slice(0, 8).map((item) => (
            <View key={item.id} style={styles.historyItem}>
              <Text style={styles.historyHeading}>{item.roadCondition}</Text>
              <Text style={styles.bodyText}>Dumper {item.dumperId} · {new Date(item.recordedAt).toLocaleString()}</Text>
              <Text style={styles.bodyText}>{item.recommendation?.recommendedTyreCategory || item.recommendation?.status}</Text>
            </View>
          ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16, paddingBottom: 32 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background },
  title: { color: Colors.text, fontSize: 23, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, marginTop: 4, marginBottom: 14 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 16, marginBottom: 12 },
  cardTitle: { color: Colors.text, fontSize: 17, fontWeight: '800', marginBottom: 8 },
  label: { color: Colors.textMuted, fontSize: 11, fontWeight: '700', letterSpacing: 0.7, marginTop: 14, marginBottom: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { borderColor: Colors.surfaceLight, backgroundColor: Colors.background, borderWidth: 1, borderRadius: 9, paddingVertical: 8, paddingHorizontal: 10 },
  optionSelected: { borderColor: Colors.primary, backgroundColor: Colors.primary + '22' },
  optionText: { color: Colors.textSecondary, fontSize: 12 },
  optionTextSelected: { color: Colors.primary, fontWeight: '700' },
  input: { backgroundColor: Colors.background, color: Colors.text, borderRadius: 9, padding: 12 },
  button: { backgroundColor: Colors.primary, borderRadius: 10, padding: 14, alignItems: 'center', marginTop: 18 },
  disabled: { opacity: 0.6 },
  buttonText: { color: Colors.black, fontWeight: '800', fontSize: 12, textAlign: 'center' },
  bodyText: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19 },
  resultStatus: { color: Colors.warning, fontWeight: '800', marginBottom: 5 },
  bullet: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 3 },
  notice: { color: Colors.warning, fontSize: 12, lineHeight: 18, marginTop: 14 },
  error: { color: Colors.critical, marginTop: 10 },
  historyItem: { borderTopColor: Colors.surfaceLight, borderTopWidth: 1, paddingTop: 10, marginTop: 8 },
  historyHeading: { color: Colors.text, fontWeight: '700', marginBottom: 3 },
});
