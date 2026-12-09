import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, money } from '@/lib/api';
import type { Order } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { useAuth } from '@/context/AuthContext';
import { Button, Empty, ErrorBox, Loading, StatusPill } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function Orders() {
  const { user } = useAuth();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload } = useFetch(
    async () => (user ? (await api<Order[]>('/orders/my')).data : []),
    [user?.id],
  );

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (!user) {
    return <Empty icon="receipt-outline" title="Login karein" text="Apne orders dekhne ke liye login karein."
      action={<Button title="Login" onPress={() => router.replace('/login')} style={{ marginTop: 14 }} />} />;
  }
  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(o) => o.id}
      contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
        onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
      ListEmptyComponent={<Empty icon="receipt-outline" title="Abhi koi order nahi" text="Jab aap order karein ge to yahan nazar aaye ga."
        action={<Button title="Shop Now" onPress={() => router.replace('/shop')} style={{ marginTop: 14 }} />} />}
      renderItem={({ item }) => (
        <Pressable style={styles.card} onPress={() => router.push({ pathname: '/orders/[id]', params: { id: item.id } })}>
          <View style={styles.row}>
            <Text style={styles.id}>#{item.id.slice(-6).toUpperCase()}</Text>
            <StatusPill status={item.status} />
          </View>
          <Text style={styles.date}>{new Date(item.created_at).toLocaleString('en-PK')}</Text>
          <Text style={styles.items} numberOfLines={2}>
            {item.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')}
          </Text>
          <Text style={styles.total}>{money(item.total)}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 6 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  id: { color: '#fff', fontWeight: '800', fontSize: 16 },
  date: { color: colors.muted, fontSize: 12 },
  items: { color: '#cfcfd8', fontSize: 14 },
  total: { color: colors.primary, fontWeight: '900', fontSize: 18, marginTop: 4 },
});
