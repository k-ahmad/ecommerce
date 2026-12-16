import React, { useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, money } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { Button, Empty, ErrorBox, Field, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

type Coupon = {
  id: string; code: string; type: 'percentage' | 'fixed'; value: number;
  minOrder?: number; expiry?: string | null; active: boolean;
};

export default function Coupons() {
  const { data, loading, error, retry, reload, setData } = useFetch(async () => (await api<Coupon[]>('/coupons')).data);
  const [f, setF] = useState({ code: '', value: '', minOrder: '', expiry: '' });
  const [type, setType] = useState<'percentage' | 'fixed'>('percentage');
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF((c) => ({ ...c, [k]: v }));

  async function add() {
    if (!f.code.trim() || !f.value.trim()) return Alert.alert('Please enter a code and a value');
    setSaving(true);
    try {
      await api('/coupons', {
        method: 'POST',
        body: {
          code: f.code.trim().toUpperCase(),
          type,
          value: Number(f.value),
          minOrder: f.minOrder.trim() ? Number(f.minOrder) : 0,
          expiry: f.expiry.trim() || null,
          active: true,
        },
      });
      setF({ code: '', value: '', minOrder: '', expiry: '' });
      await reload();
    } catch (e: any) {
      Alert.alert('Could not create coupon', e.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggle(c: Coupon, active: boolean) {
    setData((cur) => (cur ? cur.map((x) => (x.id === c.id ? { ...x, active } : x)) : cur));
    try {
      await api(`/coupons/${c.id}`, { method: 'PUT', body: { active } });
    } catch (e: any) {
      Alert.alert('Error', e.message);
      reload();
    }
  }

  function remove(c: Coupon) {
    Alert.alert('Delete coupon?', c.code, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await api(`/coupons/${c.id}`, { method: 'DELETE' });
            await reload();
          } catch (e: any) {
            Alert.alert('Error', e.message);
          }
        },
      },
    ]);
  }

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(c) => c.id}
      contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={
        <View style={{ marginBottom: 6 }}>
          <Field label="Coupon Code" placeholder="e.g. EID20" value={f.code} onChangeText={(v) => set('code')(v.toUpperCase())} autoCapitalize="characters" />
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
            {(['percentage', 'fixed'] as const).map((t) => (
              <Pressable key={t} onPress={() => setType(t)} style={[styles.chip, type === t && styles.chipOn]}>
                <Text style={[styles.chipText, type === t && { color: colors.primaryText }]}>{t === 'percentage' ? 'Percentage %' : 'Fixed Rs.'}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}><Field label={type === 'percentage' ? 'Value (%)' : 'Value (Rs.)'} value={f.value} onChangeText={set('value')} keyboardType="numeric" /></View>
            <View style={{ flex: 1 }}><Field label="Min order (Rs.)" value={f.minOrder} onChangeText={set('minOrder')} keyboardType="numeric" /></View>
          </View>
          <Field label="Expiry (YYYY-MM-DD, optional)" value={f.expiry} onChangeText={set('expiry')} placeholder="2027-01-31" />
          <Button title="Add Coupon" icon="add" onPress={add} loading={saving} />
        </View>
      }
      ListEmptyComponent={<Empty icon="pricetag-outline" title="No coupons" />}
      renderItem={({ item: c }) => (
        <View style={styles.card}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.code}>{c.code}</Text>
            <Text style={styles.muted}>
              {c.type === 'percentage' ? `${c.value}% off` : `${money(c.value)} off`}
              {c.minOrder ? ` • min ${money(c.minOrder)}` : ''}
            </Text>
            {!!c.expiry && <Text style={styles.muted}>Expires {c.expiry}</Text>}
          </View>
          <Switch value={c.active} onValueChange={(v) => toggle(c, v)} trackColor={{ true: colors.primary, false: colors.border }} />
          <Pressable hitSlop={8} onPress={() => remove(c)}>
            <Ionicons name="trash-outline" size={22} color={colors.danger} />
          </Pressable>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 38, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 14 },
  code: { color: colors.primary, fontWeight: '900', fontSize: 16, letterSpacing: 1 },
  muted: { color: colors.muted, fontSize: 12 },
});
