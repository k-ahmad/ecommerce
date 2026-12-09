import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api, money } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Empty, ErrorBox, Loading, StatusPill } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

const STATUSES = ['All', 'Pending', 'Shipped', 'Delivered', 'Cancelled'];

export default function AdminOrders() {
  const [status, setStatus] = useState('All');
  const [open, setOpen] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload, setData } = useFetch(
    async () => (await api<Order[]>('/admin/orders', { params: { status } })).data,
    [status],
  );

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  async function change(order: Order, next: string) {
    try {
      const { data: updated } = await api<Order>(`/admin/orders/${order.id}/status`, { method: 'PUT', body: { status: next } });
      setData((cur) => (cur ? cur.map((o) => (o.id === updated.id ? updated : o)) : cur));
    } catch (e: any) {
      Alert.alert('Status nahi badla', e.message);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, padding: 16 }}>
        {STATUSES.map((s) => (
          <Pressable key={s} onPress={() => setStatus(s)} style={[styles.chip, status === s && styles.chipOn]}>
            <Text style={[styles.chipText, status === s && { color: colors.primaryText }]}>{s}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading && !data ? <Loading /> : error && !data ? <ErrorBox message={error} onRetry={retry} /> : (
        <FlatList
          data={data ?? []}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
            onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
          ListEmptyComponent={<Empty icon="receipt-outline" title="Koi order nahi" />}
          renderItem={({ item: o }) => (
            <Pressable style={styles.card} onPress={() => setOpen(open === o.id ? null : o.id)}>
              <View style={styles.row}>
                <Text style={styles.id}>#{o.id.slice(-6).toUpperCase()}</Text>
                <StatusPill status={o.status} />
              </View>
              <Text style={styles.muted}>{o.customer.name} • {o.customer.phone}</Text>
              <Text style={styles.muted}>{new Date(o.created_at).toLocaleString('en-PK')}</Text>
              <Text style={styles.total}>{money(o.total)}</Text>

              {open === o.id && (
                <View style={{ gap: 6, marginTop: 8 }}>
                  <Text style={styles.muted}>{o.customer.address}, {o.customer.city}</Text>
                  {o.items.map((i, idx) => (
                    <Text key={idx} style={{ color: '#fff', fontSize: 13 }}>
                      • {i.name} × {i.quantity} — {money(i.lineTotal)}
                    </Text>
                  ))}
                  <Text style={styles.muted}>
                    Subtotal {money(o.subtotal)}{o.discount ? ` • Discount ${money(o.discount)}` : ''} • Delivery {o.deliveryFee ? money(o.deliveryFee) : 'Free'}
                  </Text>
                  <Text style={[styles.muted, { marginTop: 6 }]}>Status badlein:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {['Pending', 'Shipped', 'Delivered', 'Cancelled'].map((s) => (
                      <Pressable
                        key={s}
                        disabled={s === o.status}
                        onPress={() => change(o, s)}
                        style={[styles.chip, styles.chipSmall, s === o.status && styles.chipOn]}
                      >
                        <Text style={[styles.chipText, { fontSize: 12 }, s === o.status && { color: colors.primaryText }]}>{s}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </Pressable>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 38, justifyContent: 'center' },
  chipSmall: { height: 34, paddingHorizontal: 13 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { color: '#fff', fontWeight: '800', fontSize: 16 },
  muted: { color: colors.muted, fontSize: 13 },
  total: { color: colors.primary, fontWeight: '900', fontSize: 18, marginTop: 4 },
});
