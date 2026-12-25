import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload, setData } = useFetch(
    async () => (await api<Order[]>('/admin/orders', { params: { status } })).data,
    [status],
  );

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  async function pay(order: Order, paymentStatus: string) {
    try {
      const { data: updated } = await api<Order>(`/admin/orders/${order.id}/payment`, { method: 'PUT', body: { paymentStatus } });
      setData((cur) => (cur ? cur.map((o) => (o.id === updated.id ? updated : o)) : cur));
    } catch (e: any) {
      Alert.alert('Could not update payment', e.message);
    }
  }

  async function change(order: Order, next: string) {
    try {
      const { data: updated } = await api<Order>(`/admin/orders/${order.id}/status`, { method: 'PUT', body: { status: next } });
      setData((cur) => (cur ? cur.map((o) => (o.id === updated.id ? updated : o)) : cur));
    } catch (e: any) {
      Alert.alert('Could not update status', e.message);
    }
  }

  const q = search.trim().toLowerCase();
  const rows = (data ?? []).filter(
    (o) =>
      !q ||
      o.id.toLowerCase().includes(q) ||
      o.customer.name.toLowerCase().includes(q) ||
      o.customer.phone.includes(q),
  );
  const waNumber = (phone: string) => phone.replace(/\D/g, '').replace(/^0/, '92');

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.search}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search by name, phone or order ID"
          placeholderTextColor={colors.muted}
          style={{ flex: 1, color: '#fff', fontSize: 14 }}
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, padding: 16, paddingTop: 12 }}>
        {STATUSES.map((s) => (
          <Pressable key={s} onPress={() => setStatus(s)} style={[styles.chip, status === s && styles.chipOn]}>
            <Text style={[styles.chipText, status === s && { color: colors.primaryText }]}>{s}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {loading && !data ? <Loading /> : error && !data ? <ErrorBox message={error} onRetry={retry} /> : (
        <FlatList
          data={rows}
          keyExtractor={(o) => o.id}
          contentContainerStyle={{ padding: 16, paddingTop: 0, gap: 12, flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
            onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
          ListEmptyComponent={<Empty icon="receipt-outline" title="No orders" />}
          renderItem={({ item: o }) => (
            <Pressable style={styles.card} onPress={() => setOpen(open === o.id ? null : o.id)}>
              <View style={styles.row}>
                <Text style={styles.id}>#{o.id.slice(-6).toUpperCase()}</Text>
                <StatusPill status={o.status} />
              </View>
              <Text style={styles.muted}>{o.customer.name} • {o.customer.phone}</Text>
              <Text style={styles.muted}>{new Date(o.created_at).toLocaleString('en-PK')}</Text>
              <Text style={styles.total}>{money(o.total)}</Text>
              <Text style={styles.muted}>
                {o.paymentMethod} · {o.paymentStatus || 'Unpaid'}{o.transactionId ? ` · TID ${o.transactionId}` : ''}
              </Text>

              {open === o.id && (
                <View style={{ gap: 6, marginTop: 8 }}>
                  <Text style={styles.muted}>{o.customer.address}, {o.customer.city}</Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Pressable style={styles.contact} onPress={() => Linking.openURL(`tel:${o.customer.phone}`)}>
                      <Ionicons name="call-outline" size={16} color={colors.primary} />
                      <Text style={styles.contactText}>Call</Text>
                    </Pressable>
                    <Pressable style={styles.contact} onPress={() => Linking.openURL(`https://wa.me/${waNumber(o.customer.phone)}`)}>
                      <Ionicons name="logo-whatsapp" size={16} color="#25d366" />
                      <Text style={styles.contactText}>WhatsApp</Text>
                    </Pressable>
                  </View>
                  {o.items.map((i, idx) => (
                    <Text key={idx} style={{ color: '#fff', fontSize: 13 }}>
                      • {i.name} × {i.quantity} — {money(i.lineTotal)}
                    </Text>
                  ))}
                  <Text style={styles.muted}>
                    Subtotal {money(o.subtotal)}{o.discount ? ` • Discount ${money(o.discount)}` : ''} • Delivery {o.deliveryFee ? money(o.deliveryFee) : 'Free'}
                  </Text>
                  {o.paymentStatus === 'Awaiting Verification' && (
                    <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                      <Pressable style={styles.contact} onPress={() => pay(o, 'Paid')}>
                        <Text style={styles.contactText}>Mark paid</Text>
                      </Pressable>
                      <Pressable style={styles.contact} onPress={() => pay(o, 'Rejected')}>
                        <Text style={styles.contactText}>Reject payment</Text>
                      </Pressable>
                    </View>
                  )}
                  <Text style={[styles.muted, { marginTop: 6 }]}>Change status:</Text>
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
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, height: 44, marginHorizontal: 16, marginTop: 12 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.surface2, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, height: 36 },
  contactText: { color: '#fff', fontWeight: '600', fontSize: 13 },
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
