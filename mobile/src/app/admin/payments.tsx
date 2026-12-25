import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import type { PaymentMethod } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Button, ErrorBox, Field, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function PaymentSettings() {
  const { data, loading, error, retry, setData } = useFetch(
    async () => (await api<{ methods: PaymentMethod[] }>('/admin/settings/payment')).data.methods,
  );
  const [saving, setSaving] = useState(false);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  const change = (key: string, field: keyof PaymentMethod, value: string | boolean) =>
    setData((cur) => (cur ? cur.map((m) => (m.key === key ? { ...m, [field]: value } : m)) : cur));

  async function save() {
    setSaving(true);
    try {
      const res = await api<{ methods: PaymentMethod[] }>('/admin/settings/payment', { method: 'PUT', body: { methods: data } });
      setData(res.data.methods);
      Alert.alert('Saved', 'Customers will see the enabled methods at checkout.');
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: colors.muted }}>
          Cash on Delivery is always on. Fill in your accounts to accept Easypaisa, JazzCash or bank transfers.
        </Text>
        {(data ?? []).map((m) => (
          <View key={m.key} style={styles.card}>
            <Pressable style={styles.toggle} onPress={() => change(m.key, 'enabled', !m.enabled)}>
              <Ionicons name={m.enabled ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
              <Text style={styles.name}>{m.label}</Text>
            </Pressable>
            <Field label="Account title (name)" value={m.accountTitle} onChangeText={(t) => change(m.key, 'accountTitle', t)} autoCapitalize="words" />
            <Field label={m.key === 'bank' ? 'Account number / IBAN' : 'Mobile account number'} value={m.accountNumber} onChangeText={(t) => change(m.key, 'accountNumber', t)} />
            <Field label={m.key === 'bank' ? 'Bank name and branch (optional)' : 'Extra note (optional)'} value={m.instructions} onChangeText={(t) => change(m.key, 'instructions', t)} autoCapitalize="sentences" />
          </View>
        ))}
        <Button title="Save Payment Methods" onPress={save} loading={saving} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16 },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  name: { color: '#fff', fontWeight: '800', fontSize: 16 },
});
