import React, { useCallback, useState } from 'react';
import { FlatList, Linking, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { api } from '@/lib/api';
import { useFetch } from '@/lib/useFetch';
import { Empty, ErrorBox, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

type Msg = { id: string; name: string; email: string; phone?: string; subject?: string; message: string; read: boolean; created_at: string };

export default function Messages() {
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload } = useFetch(async () => (await api<Msg[]>('/admin/messages')).data);

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(m) => m.id}
      contentContainerStyle={{ padding: 16, gap: 12, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
        onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
      ListEmptyComponent={<Empty icon="mail-outline" title="Koi message nahi" />}
      renderItem={({ item: m }) => (
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text style={styles.name}>{m.name}</Text>
            <Text style={styles.muted}>{new Date(m.created_at).toLocaleDateString('en-PK')}</Text>
          </View>
          {!!m.subject && <Text style={{ color: colors.primary, fontWeight: '700' }}>{m.subject}</Text>}
          <Text style={{ color: '#e5e5ec', fontSize: 14, lineHeight: 20 }}>{m.message}</Text>
          <View style={{ flexDirection: 'row', gap: 16, marginTop: 6 }}>
            <Pressable onPress={() => Linking.openURL(`mailto:${m.email}`)}>
              <Text style={styles.link}>{m.email}</Text>
            </Pressable>
            {!!m.phone && (
              <Pressable onPress={() => Linking.openURL(`tel:${m.phone}`)}>
                <Text style={styles.link}>{m.phone}</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, gap: 6 },
  name: { color: '#fff', fontWeight: '800', fontSize: 15 },
  muted: { color: colors.muted, fontSize: 12 },
  link: { color: colors.primary, fontWeight: '600', fontSize: 13 },
});
