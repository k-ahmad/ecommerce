import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { getStore, setStore, type StoreSettings } from '@/lib/store';
import { Button, Field } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function AdminSettings() {
  const router = useRouter();
  const [f, setF] = useState({ ...getStore(), deliveryFee: String(getStore().deliveryFee), freeDeliveryAbove: String(getStore().freeDeliveryAbove) });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<StoreSettings>('/settings/store').then(({ data }) =>
      setF({ ...data, deliveryFee: String(data.deliveryFee), freeDeliveryAbove: String(data.freeDeliveryAbove) }),
    ).catch(() => {});
  }, []);

  const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));

  async function save() {
    setSaving(true);
    try {
      const { data } = await api<StoreSettings>('/admin/settings/store', {
        method: 'PUT',
        body: { ...f, deliveryFee: Number(f.deliveryFee), freeDeliveryAbove: Number(f.freeDeliveryAbove) },
      });
      setStore(data);
      Alert.alert('Saved', 'The website and the app will use these values.');
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
        <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 12 }}>Delivery</Text>
        <Field label="Delivery fee (Rs.)" value={f.deliveryFee} onChangeText={set('deliveryFee')} keyboardType="number-pad" />
        <Field label="Free delivery above (Rs.)" value={f.freeDeliveryAbove} onChangeText={set('freeDeliveryAbove')} keyboardType="number-pad" />

        <Text style={{ color: '#fff', fontSize: 17, fontWeight: '800', marginVertical: 12 }}>Contact details</Text>
        <Field label="WhatsApp number (with country code)" value={f.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" placeholder="923001234567" />
        <Field label="Phone number" value={f.phone} onChangeText={set('phone')} keyboardType="phone-pad" />
        <Field label="Support email" value={f.email} onChangeText={set('email')} keyboardType="email-address" />

        <Button title="Save Store Settings" onPress={save} loading={saving} />

        <Pressable
          onPress={() => router.push('/admin/payments')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 22, padding: 16, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg }}
        >
          <Ionicons name="card-outline" size={22} color={colors.primary} />
          <Text style={{ color: '#fff', fontWeight: '600', flex: 1 }}>Payment methods</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
        <Pressable
          onPress={() => router.push('/settings')}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, padding: 16, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg }}
        >
          <Ionicons name="notifications-outline" size={22} color={colors.primary} />
          <Text style={{ color: '#fff', fontWeight: '600', flex: 1 }}>My notification settings</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
