import React, { useState } from 'react';
import {
  ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { recordTyreReading } from '../services/monitoringService';
import Colors from '../constants/colors';

export default function TyreReadingScreen({ route, navigation }) {
  const { tyreId, dumperId, operatingHours: existingHours } = route.params;
  const [pressure, setPressure] = useState('');
  const [temperature, setTemperature] = useState('');
  const [operatingHours, setOperatingHours] = useState(existingHours == null ? '' : String(existingHours));
  const [source, setSource] = useState('Manual');
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const pressureValue = pressure.trim() ? Number(pressure) : undefined;
    const temperatureValue = temperature.trim() ? Number(temperature) : undefined;
    const hoursValue = operatingHours.trim() ? Number(operatingHours) : undefined;
    if ((pressureValue === undefined && temperatureValue === undefined) ||
        (pressureValue !== undefined && (!Number.isFinite(pressureValue) || pressureValue < 0)) ||
        (temperatureValue !== undefined && (!Number.isFinite(temperatureValue) || temperatureValue < -100)) ||
        (hoursValue !== undefined && (!Number.isFinite(hoursValue) || hoursValue < 0))) {
      Alert.alert('Check reading', 'Enter a valid pressure or temperature reading. Optional operating hours must be non-negative.');
      return;
    }
    setSaving(true);
    try {
      const result = await recordTyreReading(tyreId, {
        dumperId,
        ...(pressureValue !== undefined ? { pressure: pressureValue } : {}),
        ...(temperatureValue !== undefined ? { temperature: temperatureValue } : {}),
        ...(hoursValue !== undefined ? { operatingHours: hoursValue } : {}),
        source,
      });
      Alert.alert(
        'Reading recorded',
        `${result.data.status === 'Unclassified' ? 'Not classified: manufacturer limits are not configured.' : `Status: ${result.data.status}`}\n${result.message}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    } catch (error) {
      Alert.alert('Unable to save reading', error.response?.data?.message || error.message || 'The backend could not save this reading.');
    } finally {
      setSaving(false);
    }
  };

  const field = (label, value, onChangeText, placeholder, optional = false) => (
    <View style={styles.field} key={label}>
      <Text style={styles.label}>{label}{optional ? ' (optional)' : ''}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChangeText}
        keyboardType="decimal-pad"
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
      />
    </View>
  );

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={styles.card}>
        <Text style={styles.title}>Record tyre reading</Text>
        <Text style={styles.subtitle}>Manual entry; no physical TPMS is connected.</Text>
        <Text style={styles.context}>Tyre {tyreId} · Dumper {dumperId}</Text>
        {field('PRESSURE (PSI)', pressure, setPressure, 'Enter the observed pressure')}
        {field('TEMPERATURE (°C)', temperature, setTemperature, 'Enter observed temperature', true)}
        {field('OPERATING HOURS', operatingHours, setOperatingHours, 'Current total hours', true)}
        <Text style={styles.label}>READING SOURCE</Text>
        <View style={styles.options}>
          {['Manual', 'Simulated demonstration'].map((option) => (
            <TouchableOpacity key={option} style={[styles.option, source === option && styles.selected]} onPress={() => setSource(option)}>
              <Text style={[styles.optionText, source === option && styles.selectedText]}>{option}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Text style={styles.notice}>Readings are only evaluated when manufacturer pressure / temperature limits are configured for this tyre. Unconfigured readings remain unclassified, not safe.</Text>
        <TouchableOpacity style={styles.button} onPress={submit} disabled={saving}>
          {saving ? <ActivityIndicator color={Colors.black} /> : <Text style={styles.buttonText}>SAVE READING</Text>}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  content: { padding: 16 },
  card: { backgroundColor: Colors.surface, borderRadius: 14, padding: 18 },
  title: { color: Colors.text, fontSize: 22, fontWeight: '800' },
  subtitle: { color: Colors.textSecondary, marginTop: 5 },
  context: { color: Colors.primary, marginTop: 12, fontWeight: '700' },
  field: { marginTop: 14 },
  label: { color: Colors.textMuted, fontSize: 11, fontWeight: '700', marginBottom: 7 },
  input: { backgroundColor: Colors.background, color: Colors.text, borderRadius: 9, padding: 12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: { borderColor: Colors.surfaceLight, borderWidth: 1, borderRadius: 8, padding: 9 },
  selected: { borderColor: Colors.primary },
  optionText: { color: Colors.textSecondary, fontSize: 12 },
  selectedText: { color: Colors.primary, fontWeight: '700' },
  notice: { color: Colors.warning, fontSize: 12, lineHeight: 18, marginTop: 16 },
  button: { backgroundColor: Colors.primary, alignItems: 'center', padding: 14, borderRadius: 10, marginTop: 18 },
  buttonText: { color: Colors.black, fontWeight: '800' },
});
