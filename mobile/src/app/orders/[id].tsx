import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { api, money } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Button, ErrorBox, Loading, StatusPill } from '@/components/ui';
import { OrderRequests, OrderTimeline } from '@/components/OrderExtras';
import { colors, radius } from '@/constants/theme';

export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [cancelling, setCancelling] = useState(false);
  const { data: order, loading, error, retry, setData } = useFetch(async () => (await api<Order>(`/orders/${id}`)).data, [id]);

  if (loading && !order) return <Loading />;
  if (error || !order) return <ErrorBox message={error || 'Order not found.'} onRetry={retry} />;

  function cancel() {
    Alert.alert('Cancel order?', 'Only Pending orders can be cancelled.', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, cancel order',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            const { data } = await api<Order>(`/orders/${id}/cancel`, { method: 'POST' });
            setData(data);
          } catch (e: any) {
            Alert.alert('Could not cancel', e.message);
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}>
      <View style={styles.box}>
        <View style={styles.row}>
          <Text style={styles.title}>#{order.id.slice(-6).toUpperCase()}</Text>
          <StatusPill status={order.status} />
        </View>
        <Text style={styles.muted}>{new Date(order.created_at).toLocaleString('en-PK')}</Text>
        <Text style={styles.muted}>Payment: {order.paymentMethod}{order.paymentStatus ? ` · ${order.paymentStatus}` : ''}</Text>
        {!!order.transactionId && <Text style={styles.muted}>TID: {order.transactionId}</Text>}
      </View>

      <OrderTimeline order={order} />

      <View style={styles.box}>
        <Text style={styles.title}>Items</Text>
        {order.items.map((i, idx) => (
          <View key={idx} style={styles.item}>
            {i.image ? <Image source={{ uri: i.image }} style={styles.img} contentFit="cover" /> : <View style={[styles.img, { backgroundColor: colors.surface2 }]} />}
            <View style={{ flex: 1 }}>
              <Text style={{ color: '#fff', fontWeight: '600' }} numberOfLines={2}>{i.name}</Text>
              {!!(i.size || i.color) && (
                <Text style={styles.muted}>
                  {[(i.size && `Size: ${i.size}`), (i.color && `Colour: ${i.color}`)].filter(Boolean).join(' · ')}
                </Text>
              )}
              <Text style={styles.muted}>{money(i.price)} × {i.quantity}</Text>
            </View>
            <Text style={{ color: '#fff', fontWeight: '700' }}>{money(i.lineTotal)}</Text>
          </View>
        ))}
      </View>

      <View style={styles.box}>
        <Text style={styles.title}>Delivery</Text>
        <Text style={styles.value}>{order.customer.name}</Text>
        <Text style={styles.muted}>{order.customer.phone}</Text>
        <Text style={styles.muted}>{order.customer.address}, {order.customer.city}</Text>
      </View>

      <View style={styles.box}>
        <Line label="Subtotal" value={money(order.subtotal)} />
        {order.discount > 0 && <Line label={`Discount${order.coupon ? ` (${order.coupon.code})` : ''}`} value={`- ${money(order.discount)}`} />}
        <Line label="Delivery" value={order.deliveryFee ? money(order.deliveryFee) : 'Free'} />
        <View style={{ height: 1, backgroundColor: colors.border, marginVertical: 8 }} />
        <Line label="Total" value={money(order.total)} big />
      </View>

      <OrderRequests order={order} />

      {order.status === 'Pending' && (
        <Button title="Cancel Order" variant="danger" onPress={cancel} loading={cancelling} />
      )}
    </ScrollView>
  );
}

function Line({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.muted, big && { color: '#fff', fontWeight: '700', fontSize: 16 }]}>{label}</Text>
      <Text style={[styles.value, big && { color: colors.primary, fontSize: 19, fontWeight: '900' }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 4 },
  muted: { color: colors.muted, fontSize: 13 },
  value: { color: '#fff', fontSize: 14, fontWeight: '700' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  img: { width: 54, height: 54, borderRadius: 10 },
});
