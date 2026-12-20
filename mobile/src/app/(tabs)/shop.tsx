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
  { key: 'rating', label: 'Top rated' },
  { key: 'name', label: 'A - Z' },
];
const PRICES = [
  { label: 'Under 2,000', min: '', max: '2000' },
  { label: '2,000 - 10,000', min: '2000', max: '10000' },
  { label: '10,000 - 50,000', min: '10000', max: '50000' },
  { label: 'Over 50,000', min: '50000', max: '' },
];
const PAGE = 12;

export default function Shop() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('newest');
  const [inStock, setInStock] = useState(false);
  const [onSale, setOnSale] = useState(false);
  const [priceIdx, setPriceIdx] = useState<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [items, setItems] = useState<Product[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  // Search box: search only 400ms after typing stops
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
          params: { search: query, category, sort, inStock: inStock ? 'true' : undefined,
            onSale: onSale ? 'true' : undefined,
            minPrice: priceIdx !== null ? PRICES[priceIdx].min || undefined : undefined,
            maxPrice: priceIdx !== null ? PRICES[priceIdx].max || undefined : undefined,
            page: pageNo, limit: PAGE },
        });
        if (id !== requestId.current) return;
        setItems((cur) => (pageNo === 1 ? data : [...cur, ...data]));
        setPage(pageNo);
        setPages(raw?.pagination?.pages ?? 1);
        setTotal(raw?.pagination?.total ?? data.length);
      } catch (e: any) {
        if (id === requestId.current) setError(e.message);
      } finally {
        if (id === requestId.current) {
          setLoading(false);
          setMore(false);
        }
      }
    },
    [query, category, sort, inStock, onSale, priceIdx],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  // Search suggestions (top 5 names) while the search box is focused
  useEffect(() => {
    if (!focused || search.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    let cancelled = false;
    const t = setTimeout(() => {
      api<Product[]>('/products', { params: { search: search.trim(), limit: 5 } })
        .then((r) => !cancelled && setSuggestions(r.data))
        .catch(() => {});
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [search, focused]);

  const active: { key: string; label: string; clear: () => void }[] = [];
  if (category !== 'All') active.push({ key: 'c', label: category, clear: () => setCategory('All') });
  if (query) active.push({ key: 'q', label: `"${query}"`, clear: () => setSearch('') });
  if (onSale) active.push({ key: 's', label: 'On sale', clear: () => setOnSale(false) });
  if (inStock) active.push({ key: 'i', label: 'In stock', clear: () => setInStock(false) });
  if (priceIdx !== null) active.push({ key: 'p', label: `Rs. ${PRICES[priceIdx].label}`, clear: () => setPriceIdx(null) });
  const clearAll = () => {
    setSearch('');
    setCategory('All');
    setOnSale(false);
    setInStock(false);
    setPriceIdx(null);
  };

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
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 200)}
        />
        {!!search && (
          <Pressable onPress={() => setSearch('')} hitSlop={8}>
            <Ionicons name="close-circle" size={19} color={colors.muted} />
          </Pressable>
        )}
      </View>

      {focused && suggestions.length > 0 && (
        <View style={styles.suggest}>
          {suggestions.map((p) => (
            <Pressable
              key={p.id}
              style={styles.suggestRow}
              onPress={() => {
                setSearch(p.name);
                setFocused(false);
              }}
            >
              <Ionicons name="search" size={15} color={colors.muted} />
              <Text style={{ color: '#fff', flex: 1 }} numberOfLines={1}>{p.name}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>{p.category}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {[{ id: 'all', name: 'All' } as Category, ...categories].map((c) => (
          <Chip key={c.id} label={c.name} on={category === c.name} onPress={() => setCategory(c.name)} />
        ))}
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {SORTS.map((s) => (
          <Chip key={s.key} label={s.label} on={sort === s.key} onPress={() => setSort(s.key)} small />
        ))}
        <Chip label="On sale" on={onSale} onPress={() => setOnSale((v) => !v)} small />
        <Chip label="In stock only" on={inStock} onPress={() => setInStock((v) => !v)} small />
      </ScrollView>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {PRICES.map((pr, i) => (
          <Chip key={pr.label} label={`Rs. ${pr.label}`} on={priceIdx === i} onPress={() => setPriceIdx(priceIdx === i ? null : i)} small />
        ))}
      </ScrollView>

      {active.length > 0 && (
        <View style={styles.activeWrap}>
          {active.map((a) => (
            <Pressable key={a.key} onPress={a.clear} style={styles.activeChip}>
              <Text style={styles.activeText}>{a.label}</Text>
              <Ionicons name="close" size={13} color={colors.primary} />
            </Pressable>
          ))}
          <Pressable onPress={clearAll} style={[styles.activeChip, { borderColor: colors.border }]}>
            <Text style={[styles.activeText, { color: colors.muted }]}>Clear all</Text>
          </Pressable>
        </View>
      )}

      {!loading && !error && <Text style={{ color: colors.muted, fontSize: 13 }}>{total} product{total === 1 ? '' : 's'} found</Text>}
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
              <Empty icon="search-outline" title="No products found" text="Try a different search or filter." />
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
  suggest: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 4 },
  suggestRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, paddingHorizontal: 10 },
  activeWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  activeChip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, height: 32,
    borderRadius: radius.pill, borderWidth: 1, borderColor: colors.primary,
  },
  activeText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});
