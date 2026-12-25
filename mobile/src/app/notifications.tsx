import React, { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { Empty, ErrorBox, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

type Item = { id: string; title: string; body: string; to?: string; read: boolean; created_at: string };

const when = (d: string) =>
  new Date(d).toLocaleString('en-PK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function Notifications() {
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload } = useFetch(
    async () => (await api<{ items: Item[]; unread: number }>('/notifications')).data,
  );

  // Opening the screen marks everything as read (the unread dots stay for this visit)
  useFocusEffect(
    useCallback(() => {
      reload();
      const t = setTimeout(() => api('/notifications/read', { method: 'POST', body: {} }).catch(() => {}), 1500);
      return () => clearTimeout(t);
    }, [reload]),
  );

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <FlatList
      data={data?.items ?? []}
      keyExtractor={(n) => n.id}
      contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
        onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
      ListEmptyComponent={<Empty icon="notifications-off-outline" title="No notifications yet" text="Order updates and replies will appear here." />}
      renderItem={({ item }) => (
        <Pressable
          onPress={() => item.to && router.push(item.to as any)}
          style={[styles.card, !item.read && styles.unread]}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={styles.title}>{item.title}</Text>
            {!item.read && <View style={styles.dot} />}
          </View>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.time}>{when(item.created_at)}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 14, gap: 4 },
  unread: { borderColor: colors.primary },
  title: { color: '#fff', fontWeight: '800', fontSize: 15, flex: 1 },
  body: { color: '#d4d4dc', fontSize: 14, lineHeight: 20 },
  time: { color: colors.muted, fontSize: 12 },
  dot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary, marginTop: 5 },
});
