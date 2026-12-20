import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import type { OrderRequest } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Empty, ErrorBox, Field, Loading } from '@/components/ui';
import { statusColor } from '@/components/OrderExtras';
import { colors, radius } from '@/constants/theme';

const STATUSES = ['Open', 'In Progress', 'Resolved', 'Rejected'] as const;

export default function Requests() {
  const [filter, setFilter] = useState<string>('Open');
  const [refreshing, setRefreshing] = useState(false);
  const [replies, setReplies] = useState<Record<string, string>>({});
  const { data, loading, error, retry, reload, setData } = useFetch(
    async () => (await api<OrderRequest[]>('/admin/requests', { params: { status: filter } })).data,
    [filter],
  );

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  async function save(item: OrderRequest, status: string) {
    try {
      const reply = replies[item.id] ?? item.reply ?? '';
      const { data: updated } = await api<OrderRequest>(`/admin/requests/${item.id}`, { method: 'PUT', body: { status, reply } });
      setData((data ?? []).filter((r) => filter === 'All' || r.id !== updated.id || filter === updated.status).map((r) => (r.id === updated.id ? updated : r)));
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ height: 56 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
          {['All', ...STATUSES].map((s) => (
            <Pressable key={s} onPress={() => setFilter(s)} style={[styles.chip, filter === s && styles.chipOn]}>
              <Text style={[styles.chipText, filter === s && { color: colors.primaryText }]}>{s}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>

      {loading && !data ? <Loading /> : error && !data ? <ErrorBox message={error} onRetry={retry} /> : (
        <FlatList
          data={data ?? []}
          keyExtractor={(r) => r.id}
          contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
            onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
          ListEmptyComponent={<Empty icon="checkmark-done-outline" title="No requests" text="Nothing in this list." />}
          renderItem={({ item: r }) => (
            <View style={styles.card}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={styles.name}>{r.type}</Text>
                <Text style={{ color: statusColor(r.status), fontWeight: '800' }}>{r.status}</Text>
              </View>
              <Text style={styles.muted}>{r.userName} · {r.email}</Text>
              <Text style={styles.muted}>Order #{r.order_id.slice(-6).toUpperCase()} · {new Date(r.created_at).toLocaleDateString('en-PK')}</Text>
              <Text style={{ color: '#e5e5ec', lineHeight: 20 }}>{r.message}</Text>
              <Field
                placeholder="Reply to the customer"
                value={replies[r.id] ?? r.reply ?? ''}
                onChangeText={(t) => setReplies((cur) => ({ ...cur, [r.id]: t }))}
                multiline
                autoCapitalize="sentences"
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {STATUSES.filter((s) => s !== r.status).map((s) => (
                  <Pressable key={s} onPress={() => save(r, s)} style={styles.action}>
                    <Text style={styles.actionText}>Mark {s}</Text>
                  </Pressable>
                ))}
                <Pressable onPress={() => save(r, r.status)} style={styles.action}>
                  <Text style={styles.actionText}>Save reply</Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 36, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 6 },
  name: { color: '#fff', fontWeight: '800', fontSize: 16 },
  muted: { color: colors.muted, fontSize: 12 },
  action: { backgroundColor: colors.surface2, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, height: 36, justifyContent: 'center' },
  actionText: { color: '#fff', fontWeight: '600', fontSize: 13 },
});
