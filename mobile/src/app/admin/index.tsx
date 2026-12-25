import React, { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter, type Href } from 'expo-router';
import { api, money } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { ErrorBox, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

type Stats = {
  totalOrders: number; pendingOrders: number; deliveredOrders: number; cancelledOrders: number;
  totalSales: number; totalProducts: number; lowStockProducts: number; totalUsers: number;
  blockedUsers: number; unreadMessages: number; openRequests?: number;
  topProducts?: { name: string; quantity: number; revenue: number }[];
  lowStockList?: { id: string; name: string; stock: number }[];
};

export default function AdminHome() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload } = useFetch(async () => (await api<Stats>('/admin/stats')).data);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;
  const s = data!;

  const tiles = [
    { label: 'Total Sales', value: money(s.totalSales), icon: 'cash-outline', note: 'Delivered orders' },
    { label: 'Orders', value: String(s.totalOrders), icon: 'receipt-outline', note: `${s.pendingOrders} pending` },
    { label: 'Products', value: String(s.totalProducts), icon: 'cube-outline', note: `${s.lowStockProducts} low stock` },
    { label: 'Customers', value: String(s.totalUsers), icon: 'people-outline', note: `${s.blockedUsers} blocked` },
  ];

  const links: { label: string; icon: keyof typeof Ionicons.glyphMap; to: Href; badge?: number }[] = [
    { label: 'Orders', icon: 'receipt-outline', to: '/admin/orders', badge: s.pendingOrders },
    { label: 'Products', icon: 'cube-outline', to: '/admin/products' },
    { label: 'Categories', icon: 'albums-outline', to: '/admin/categories' },
    { label: 'Coupons', icon: 'pricetag-outline', to: '/admin/coupons' },
    { label: 'Customers', icon: 'people-outline', to: '/admin/customers' },
    { label: 'Returns & Complaints', icon: 'return-down-back-outline', to: '/admin/requests', badge: s.openRequests },
    { label: 'Store Settings', icon: 'settings-outline', to: '/admin/settings' },
    { label: 'Payment Methods', icon: 'card-outline', to: '/admin/payments' },
    { label: 'Messages', icon: 'mail-outline', to: '/admin/messages', badge: s.unreadMessages },
  ];

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
        onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
    >
      <View style={styles.grid}>
        {tiles.map((t) => (
          <View key={t.label} style={styles.tile}>
            <Ionicons name={t.icon as any} size={22} color={colors.primary} />
            <Text style={styles.value}>{t.value}</Text>
            <Text style={styles.label}>{t.label}</Text>
            <Text style={styles.note}>{t.note}</Text>
          </View>
        ))}
      </View>

      {!!s.lowStockList?.length && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Low stock</Text>
          {s.lowStockList.map((p) => (
            <Pressable key={p.id} style={styles.panelRow} onPress={() => router.push({ pathname: '/admin/product-form', params: { id: p.id } } as any)}>
              <Text style={styles.panelName} numberOfLines={1}>{p.name}</Text>
              <Text style={{ color: p.stock === 0 ? colors.danger : '#facc15', fontWeight: '800' }}>
                {p.stock === 0 ? 'Out of stock' : `${p.stock} left`}
              </Text>
            </Pressable>
          ))}
        </View>
      )}

      {!!s.topProducts?.length && (
        <View style={styles.panel}>
          <Text style={styles.panelTitle}>Best sellers</Text>
          {s.topProducts.map((p, i) => (
            <View key={p.name} style={styles.panelRow}>
              <Text style={styles.panelName} numberOfLines={1}>{i + 1}. {p.name}</Text>
              <Text style={{ color: colors.primary, fontWeight: '800' }}>{p.quantity} sold</Text>
            </View>
          ))}
        </View>
      )}

      <View style={styles.list}>
        {links.map((l) => (
          <Pressable key={l.label} style={styles.link} onPress={() => router.push(l.to)}>
            <Ionicons name={l.icon} size={22} color={colors.primary} />
            <Text style={styles.linkText}>{l.label}</Text>
            {!!l.badge && (
              <View style={styles.badge}><Text style={styles.badgeText}>{l.badge}</Text></View>
            )}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47.8%', backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 3 },
  value: { color: '#fff', fontSize: 20, fontWeight: '900', marginTop: 6 },
  label: { color: '#fff', fontSize: 13, fontWeight: '600' },
  note: { color: colors.muted, fontSize: 11 },
  panel: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 10 },
  panelTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  panelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  panelName: { color: '#e5e5ec', flex: 1, fontSize: 14 },
  list: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderBottomColor: colors.border, borderBottomWidth: StyleSheet.hairlineWidth },
  linkText: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '600' },
  badge: { backgroundColor: colors.primary, borderRadius: 10, minWidth: 22, height: 22, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: colors.primaryText, fontSize: 12, fontWeight: '800' },
});
