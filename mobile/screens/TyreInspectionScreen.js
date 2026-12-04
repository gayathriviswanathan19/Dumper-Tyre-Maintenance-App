import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { recordTyreInspection } from '../services/monitoringService';
import Colors from '../constants/colors';

const TREAD_STATES = ['Good', 'Monitor', 'Poor', 'Unsafe'];
const DAMAGE_TYPES = ['None observed', 'Cut', 'Puncture', 'Crack', 'Bulge', 'Uneven wear', 'Other'];

export default function TyreInspectionScreen({ route, navigation }) {
  const { tyreId, dumperId } = route.params;
  const [inspector, setInspector] = useState('');
  const [treadCondition, setTreadCondition] = useState('');
  const [damageType, setDamageType] = useState('');
  const [wear, setWear] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const wearValue = wear.trim() ? Number(wear) : undefined;
    if (!inspector.trim() || !treadCondition || !description.trim()) {
      Alert.alert('Required information', 'Enter the inspector, tread condition, and inspection notes.');
      return;
    }
    if (wearValue !== undefined && (!Number.isFinite(wearValue) || wearValue < 0 || wearValue > 100)) {
      Alert.alert('Invalid wear', 'Enter wear as a percentage from 0 to 100.');
      return;
    }
    setSaving(true);
    try {
      await recordTyreInspection(tyreId, {
        dumperId,
        inspector: inspector.trim(),
        treadCondition,
        ...(wearValue !== undefined ? { wear: wearValue } : {}),
        ...(damageType && damageType !== 'None observed' ? { damageType } : {}),
        description: description.trim(),
      });
      Alert.alert('Inspection saved', 'The inspection is recorded. Reported concerns remain flagged until qualified review.', [
        { text: 'OK', onPress: () => navigation.goBack() },
      ]);
    } catch (error) {
      Alert.alert('Unable to save inspection', error.response?.data?.message || error.message || 'The backend could not save this inspection.');
    } finally {
      setSaving(false);
    }
  };

  const selector = (title, options, value, onSelect) => (
    <View style={styles.field} key={title}>
      <Text style={styles.label}>{title}</Text>
      <View style={styles.options}>
        {options.map((option) => (
          <TouchableOpacity key={option} style={[styles.option, value === option && styles.selected]} onPress={() => onSelect(option)}>
            <Text style={[styles.optionText, value === option && styles.selectedText]}>{option}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Manual tyre inspection</Text>
        <Text style={styles.subtitle}>Physical damage must be visually inspected; pressure/temperature readings do not detect all defects.</Text>
        <Text style={styles.context}>Tyre {tyreId} · Dumper {dumperId}</Text>
        <Text style={styles.label}>INSPECTOR</Text>
        <TextInput style={styles.input} value={inspector} onChangeText={setInspector} placeholder="Inspector name" placeholderTextColor={Colors.textMuted} />
        {selector('TREAD / OVERALL CONDITION', TREAD_STATES, treadCondition, setTreadCondition)}
        {selector('OBSERVED DAMAGE', DAMAGE_TYPES, damageType, setDamageType)}
        <Text style={styles.label}>WEAR (0–100%, optional)</Text>
        <TextInput style={styles.input} value={wear} onChangeText={setWear} keyboardType="decimal-pad" placeholder="Observed wear percentage" placeholderTextColor={Colors.textMuted} />
        <Text style={styles.label}>INSPECTION NOTES</Text>
        <TextInput style={[styles.input, styles.multiline]} value={description} onChangeText={setDescription} multiline placeholder="Describe visual findings and action needed" placeholderTextColor={Colors.textMuted} />
        <Text style={styles.notice}>Unsafe conditions are not automatically cleared by later readings. Follow site safety procedure and obtain qualified inspection for critical findings.</Text>
        <TouchableOpacity style={styles.button} onPress={submit} disabled={saving}>
          {saving ? <ActivityIndicator color={Colors.black} /> : <Text style={styles.buttonText}>SAVE INSPECTION</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18 },
  title: { color: Colors.text, fontSize: 21, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, fontSize: 13, lineHeight: 19, marginTop: 5 },
  context: { color: Colors.primary, fontWeight: '700', marginTop: 12 },
  field: { marginTop: 15 },
  label: { color: Colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 7 },
  input: { backgroundColor: Colors.background, color: Colors.text, borderRadius: 9, padding: 12 },
  multiline: { minHeight: 95, textAlignVertical: 'top' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { borderColor: Colors.surfaceLight, borderWidth: 1, borderRadius: 8, padding: 9 },
  selected: { borderColor: Colors.primary },
  optionText: { color: Colors.textSecondary, fontSize: 12 },
  selectedText: { color: Colors.primary, fontWeight: '700' },
  notice: { color: Colors.warning, fontSize: 12, lineHeight: 18, marginTop: 16 },
  button: { backgroundColor: Colors.primary, alignItems: 'center', padding: 14, borderRadius: 10, marginTop: 18 },
  buttonText: { color: Colors.black, fontWeight: '800' },
});
