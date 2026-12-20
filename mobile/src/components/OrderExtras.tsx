import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import type { Order, OrderRequest } from '@/lib/types';
import { Button, Field } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

const STEPS = ['Pending', 'Shipped', 'Delivered'] as const;
const LABEL: Record<string, string> = { Pending: 'Order placed', Shipped: 'Shipped', Delivered: 'Delivered' };

const fmt = (d?: string) =>
  d ? new Date(d).toLocaleDateString('en-PK', { day: 'numeric', month: 'short', year: 'numeric' }) : '';

/** Vertical tracking timeline: Placed -> Shipped -> Delivered (or Cancelled). */
export function OrderTimeline({ order }: { order: Order }) {
  const dates: Record<string, string> = {};
  (order.history || []).forEach((h) => { dates[h.status] = h.at; });
  if (!dates.Pending) dates.Pending = order.created_at;

  if (order.status === 'Cancelled') {
    return (
      <View style={styles.box}>
        <Text style={styles.title}>Order Tracking</Text>
        <View style={styles.step}>
          <View style={[styles.dot, { backgroundColor: colors.danger, borderColor: colors.danger }]}>
            <Ionicons name="close" size={14} color="#fff" />
          </View>
          <View>
            <Text style={styles.stepText}>Order cancelled</Text>
            <Text style={styles.muted}>{fmt(dates.Cancelled)}</Text>
          </View>
        </View>
      </View>
    );
  }

  const current = STEPS.indexOf(order.status as any);
  return (
    <View style={styles.box}>
      <Text style={styles.title}>Order Tracking</Text>
      {STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <View key={s} style={styles.step}>
            <View style={{ alignItems: 'center' }}>
              <View style={[styles.dot, done && styles.dotOn]}>
                {done && <Ionicons name="checkmark" size={14} color={colors.primaryText} />}
              </View>
              {i < STEPS.length - 1 && <View style={[styles.line, i < current && { backgroundColor: colors.primary }]} />}
            </View>
            <View style={{ paddingBottom: 18 }}>
              <Text style={[styles.stepText, !done && { color: colors.muted }]}>{LABEL[s]}</Text>
              {done && !!dates[s] && <Text style={styles.muted}>{fmt(dates[s])}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Return / complaint requests of one order (customer side). */
export function OrderRequests({ order }: { order: Order }) {
  const [items, setItems] = useState<OrderRequest[]>([]);
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<'Complaint' | 'Return'>('Complaint');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const canReturn = order.status === 'Delivered';
  const cancelled = order.status === 'Cancelled';

  useEffect(() => {
    api<OrderRequest[]>(`/orders/${order.id}/requests`).then((r) => setItems(r.data)).catch(() => {});
  }, [order.id]);

  async function send() {
    if (message.trim().length < 5) return Alert.alert('Add details', 'Please describe the problem (at least 5 characters).');
    setBusy(true);
    try {
      const { data } = await api<OrderRequest>(`/orders/${order.id}/requests`, { method: 'POST', body: { type, message: message.trim() } });
      setItems((cur) => [data, ...cur]);
      setMessage('');
      setOpen(false);
    } catch (e: any) {
      Alert.alert('Could not send', e.message);
    } finally {
      setBusy(false);
    }
  }

  if (cancelled && !items.length) return null;

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Return / Complaint</Text>

      {!cancelled && !open && <Button title="Need help with this order?" variant="outline" onPress={() => setOpen(true)} />}

      {open && (
        <View style={{ marginTop: 4 }}>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
            {(['Complaint', 'Return'] as const).map((t) => {
              const disabled = t === 'Return' && !canReturn;
              return (
                <Pressable key={t} disabled={disabled} onPress={() => setType(t)}
                  style={[styles.chip, type === t && styles.chipOn, disabled && { opacity: 0.4 }]}>
                  <Text style={[styles.chipText, type === t && { color: colors.primaryText }]}>{t}</Text>
                </Pressable>
              );
            })}
          </View>
          {!canReturn && <Text style={[styles.muted, { marginBottom: 10 }]}>Returns can be requested after the order is delivered.</Text>}
          <Field placeholder="Tell us what went wrong..." value={message} onChangeText={setMessage} multiline autoCapitalize="sentences" />
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Button title="Submit" onPress={send} loading={busy} style={{ flex: 1 }} />
            <Button title="Cancel" variant="outline" onPress={() => setOpen(false)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {items.map((r) => (
        <View key={r.id} style={styles.req}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{r.type}</Text>
            <Text style={{ color: statusColor(r.status), fontWeight: '800', fontSize: 12 }}>{r.status}</Text>
          </View>
          <Text style={styles.muted}>{fmt(r.created_at)}</Text>
          <Text style={{ color: '#e5e5ec' }}>{r.message}</Text>
          {!!r.reply && <Text style={{ color: colors.primary }}>Store reply: {r.reply}</Text>}
        </View>
      ))}
    </View>
  );
}

export function statusColor(s: string) {
  if (s === 'Resolved') return colors.primary;
  if (s === 'Rejected') return colors.danger;
  if (s === 'In Progress') return '#60a5fa';
  return '#facc15';
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 6 },
  title: { color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 6 },
  muted: { color: colors.muted, fontSize: 13 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  dot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 },
  dotOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  line: { width: 2, flex: 1, minHeight: 26, backgroundColor: colors.border, marginTop: 2 },
  stepText: { color: '#fff', fontWeight: '700', fontSize: 15 },
  chip: { backgroundColor: colors.surface2, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 38, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700' },
  req: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: 12, gap: 4, marginTop: 8 },
});
