import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import type { Category, Product } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { Empty, ErrorBox } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'price-low', label: 'Price: Low' },
  { key: 'price-high', label: 'Price: High' },
  { key: 'name', label: 'A - Z' },
];
const PAGE = 12;

export default function Shop() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('newest');
  const [inStock, setInStock] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  // Search box: likhna rukne ke 400ms baad hi search karo
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 400);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    api<Category[]>('/categories').then((r) => setCategories(r.data)).catch(() => {});
  }, []);

  const load = useCallback(
    async (pageNo: number) => {
      const id = ++requestId.current;
      pageNo === 1 ? setLoading(true) : setMore(true);
      setError('');
      try {
        const { data, raw } = await api<Product[]>('/products', {
          params: { search: query, category, sort, inStock: inStock ? 'true' : undefined, page: pageNo, limit: PAGE },
        });
        if (id !== requestId.current) return;
        setItems((cur) => (pageNo === 1 ? data : [...cur, ...data]));
        setPage(pageNo);
        setPages(raw?.pagination?.pages ?? 1);
      } catch (e: any) {
        if (id === requestId.current) setError(e.message);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setMore(false);
        }
      }
    },
    [query, category, sort, inStock],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const Header = (
    <View style={{ gap: 12, paddingBottom: 6 }}>
      <View style={styles.search}>
        <Ionicons name="search" size={19} color={colors.muted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search products..."
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
          returnKeyType="search"
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={19} color={colors.muted} />
          </Pressable>
        )}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[{ id: 'all', name: 'All' } as Category, ...categories].map((c) => (
          <Chip key={c.id} label={c.name} on={category === c.name} onPress={() => setCategory(c.name)} />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {SORTS.map((s) => (
          <Chip key={s.key} label={s.label} on={sort === s.key} onPress={() => setSort(s.key)} small />
        ))}
        <Chip label="In stock only" on={inStock} onPress={() => setInStock((v) => !v)} small />
      </ScrollView>
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      {error && !items.length ? (
        <ErrorBox message={error} onRetry={() => load(1)} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          numColumns={2}
          ListHeaderComponent={Header}
          columnWrapperStyle={{ gap: 12 }}
          contentContainerStyle={{ gap: 12, padding: 16, paddingBottom: 30, flexGrow: 1 }}
          renderItem={({ item }) => (
            <View style={{ flex: 1 }}>
              <ProductCard product={item} />
            </View>
          )}
          onEndReachedThreshold={0.4}
          onEndReached={() => {
            if (!loading && !more && page < pages) load(page + 1);
          }}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator color={colors.primary} size="large" style={{ marginTop: 60 }} />
            ) : (
              <Empty icon="search-outline" title="Koi product nahi mila" text="Search ya filter badal kar dekhein." />
            )
          }
          ListFooterComponent={more ? <ActivityIndicator color={colors.primary} style={{ margin: 16 }} /> : undefined}
        />
      )}
    </View>
  );
}

function Chip({ label, on, onPress, small }: { label: string; on: boolean; onPress: () => void; small?: boolean }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, small && styles.chipSmall, on && styles.chipOn]}>
      <Text style={[styles.chipText, small && { fontSize: 12 }, on && { color: colors.primaryText }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 14, height: 50,
  },
  searchInput: { flex: 1, color: '#fff', fontSize: 15 },
  chip: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill,
    paddingHorizontal: 16, height: 40, justifyContent: 'center',
  },
  chipSmall: { height: 34, paddingHorizontal: 13 },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
