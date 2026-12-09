import React, { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { api, money } from '@/lib/api';
import type { Product } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { Empty, ErrorBox, Loading } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function AdminProducts() {
  const router = useRouter();
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const { data, loading, error, retry, reload, setData } = useFetch(
    async () => (await api<Product[]>('/products', { params: { limit: 500, sort: 'newest' } })).data,
  );

  useFocusEffect(useCallback(() => { reload(); }, [reload]));

  const list = (data ?? []).filter((p) =>
    `${p.name} ${p.category}`.toLowerCase().includes(search.trim().toLowerCase()),
  );

  function remove(p: Product) {
    Alert.alert('Delete product?', `"${p.name}" hamesha ke liye hat jaye ga.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await api(`/products/${p.id}`, { method: 'DELETE' });
            setData((cur) => (cur ? cur.filter((x) => x.id !== p.id) : cur));
          } catch (e: any) {
            Alert.alert('Delete nahi hua', e.message);
          }
        },
      },
    ]);
  }

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.top}>
        <View style={styles.search}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput value={search} onChangeText={setSearch} placeholder="Search products..." placeholderTextColor={colors.muted} style={{ flex: 1, color: '#fff' }} />
        </View>
        <Pressable style={styles.add} onPress={() => router.push('/admin/product-form')}>
          <Ionicons name="add" size={26} color={colors.primaryText} />
        </Pressable>
      </View>

      <FlatList
        data={list}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 10, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} tintColor={colors.primary}
          onRefresh={async () => { setRefreshing(true); await reload(); setRefreshing(false); }} />}
        ListEmptyComponent={<Empty icon="cube-outline" title="Koi product nahi" />}
        renderItem={({ item: p }) => (
          <View style={styles.card}>
            {p.image ? <Image source={{ uri: p.image }} style={styles.img} contentFit="cover" /> : <View style={[styles.img, { backgroundColor: colors.surface2 }]} />}
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.name} numberOfLines={2}>{p.name}</Text>
              <Text style={styles.muted}>{p.category}</Text>
              <Text style={styles.price}>{money(p.price)}</Text>
              <Text style={{ color: p.stock <= 5 ? colors.warning : colors.muted, fontSize: 12 }}>
                Stock: {p.stock}{p.stock <= 0 ? ' (out)' : p.stock <= 5 ? ' (low)' : ''}
              </Text>
            </View>
            <View style={{ gap: 14 }}>
              <Pressable hitSlop={8} onPress={() => router.push({ pathname: '/admin/product-form', params: { id: p.id } })}>
                <Ionicons name="create-outline" size={22} color={colors.primary} />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => remove(p)}>
                <Ionicons name="trash-outline" size={22} color={colors.danger} />
              </Pressable>
            </View>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', gap: 10, padding: 16, alignItems: 'center' },
  search: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 12, height: 48 },
  add: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 12 },
  img: { width: 70, height: 70, borderRadius: 12 },
  name: { color: '#fff', fontWeight: '700', fontSize: 14 },
  muted: { color: colors.muted, fontSize: 12 },
  price: { color: colors.primary, fontWeight: '800' },
});
