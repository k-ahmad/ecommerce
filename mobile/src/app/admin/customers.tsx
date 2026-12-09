import React, { useCallback } from 'react';
import { Alert, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import type { User } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { Button, Empty, ErrorBox, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function Customers() {
  const { data, loading, error, retry, reload, setData } = useFetch(async () => (await api<User[]>('/admin/users')).data);
  const [refreshing, setRefreshing] = React.useState(false);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  function toggle(u: User) {
    const blocking = !u.isBlocked;
    Alert.alert(blocking ? 'Block customer?' : 'Unblock customer?', `${u.name} (${u.email})`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: blocking ? 'Block' : 'Unblock',
        style: blocking ? 'destructive' : 'default',
        onPress: async () => {
          try {
            const { data: updated } = await api<User>(`/admin/users/${u.id}/block`, { method: 'PUT' });
            setData((cur) => (cur ? cur.map((x) => (x.id === updated.id ? updated : x)) : cur));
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
      keyExtractor={(u) => u.id}
      contentContainerStyle={{ padding: 16, gap: 10, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
        onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
      ListEmptyComponent={<Empty icon="people-outline" title="Abhi koi customer nahi" />}
      renderItem={({ item: u }) => (
        <View style={styles.card}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.name}>{u.name}</Text>
            <Text style={styles.muted}>{u.email}</Text>
            {!!u.phone && <Text style={styles.muted}>{u.phone}</Text>}
            {u.isBlocked && <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>BLOCKED</Text>}
          </View>
          <Button
            title={u.isBlocked ? 'Unblock' : 'Block'}
            variant={u.isBlocked ? 'outline' : 'danger'}
            onPress={() => toggle(u)}
            style={{ height: 40, paddingHorizontal: 14 }}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 14 },
  name: { color: '#fff', fontWeight: '700', fontSize: 15 },
  muted: { color: colors.muted, fontSize: 13 },
});
