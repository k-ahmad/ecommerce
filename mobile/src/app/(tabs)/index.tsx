import React, { useCallback, useRef, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '@/lib/api';
import { useAuth } from '@/context/AuthContext';
import type { Category, Coupon, Product } from '@/lib/types';
import { getRecentIds } from '@/lib/recent';
import { useFetch } from '@/lib/useFetch';
import { ProductCard } from '@/components/ProductCard';
import { CouponsRow, DealsRow, PromoBanners, RecentRow } from '@/components/HomeSections';
import { Button, ErrorBox, Loading, SectionTitle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { useStoreSettings } from '@/lib/store';

export default function Home() {
  const router = useRouter();
  const { user } = useAuth();
  const { freeDeliveryAbove: FREE_DELIVERY_ABOVE } = useStoreSettings();
  const [unread, setUnread] = useState(0);
  const [active, setActive] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const listRef = useRef<FlatList<Product>>(null);
  const y = useRef({ deals: 0, coupons: 0 });

  // Refresh "Recently Viewed" every time the Home tab comes into view
  useFocusEffect(
    useCallback(() => {
      getRecentIds().then(setRecentIds);
      if (user) {
        api<{ unread: number }>('/notifications').then((r) => setUnread(r.data.unread)).catch(() => {});
      }
    }, [user]),
  );

  const { data, loading, error, retry, reload } = useFetch(async () => {
    const [p, c, k] = await Promise.all([
      api<Product[]>('/products', { params: { limit: 500 } }),
      api<Category[]>('/categories'),
      api<Coupon[]>('/coupons/active').catch(() => ({ data: [] as Coupon[] })),
    ]);
    return { products: p.data, categories: c.data, coupons: k.data };
  });

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }, [reload]);

  if (loading && !data) return <Loading />;
  if (error && !data) return <ErrorBox message={error} onRetry={retry} />;

  const products = data?.products ?? [];
  const categories = data?.categories ?? [];
  const coupons = data?.coupons ?? [];
  const featured = (active === 'All' ? products : products.filter((p) => p.category === active)).slice(0, 8);

  const Header = (
    <View>
      <View style={styles.topBar}>
        <Text style={styles.brand}>
          NOVA<Text style={{ color: colors.primary }}>STORE.</Text>
        </Text>
        <View style={styles.topRight}>
          {!user && (
            <Pressable onPress={() => router.push('/login')} style={styles.loginBtn} hitSlop={6}>
              <Ionicons name="log-in-outline" size={16} color={colors.primaryText} />
              <Text style={styles.loginText}>Login</Text>
            </Pressable>
          )}
          {!!user && (
            <Pressable onPress={() => router.push('/notifications')} hitSlop={10} accessibilityLabel="Notifications">
              <Ionicons name="notifications-outline" size={24} color="#fff" />
              {unread > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{unread > 9 ? '9+' : unread}</Text>
                </View>
              )}
            </Pressable>
          )}
          <Pressable onPress={() => router.push('/contact')} hitSlop={10}>
            <Ionicons name="chatbubble-ellipses-outline" size={24} color="#fff" />
          </Pressable>
        </View>
      </View>

      <View style={styles.hero}>
        <Text style={styles.eyebrow}>NEW COLLECTION</Text>
        <Text style={styles.heroTitle}>
          Shop Smart.{'\n'}Live <Text style={{ color: colors.primary }}>Better.</Text>
        </Text>
        <Text style={styles.heroText}>
          Discover quality products delivered to your door with Cash on Delivery.
        </Text>
        <Button title="Shop Collection" icon="arrow-forward" onPress={() => router.push('/shop')} style={{ alignSelf: 'flex-start', marginTop: 16 }} />

        <View style={styles.stats}>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{products.length}</Text>
            <Text style={styles.statLabel}>Products</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>{categories.length}</Text>
            <Text style={styles.statLabel}>Categories</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statNum}>Rs. {FREE_DELIVERY_ABOVE.toLocaleString('en-PK')}+</Text>
            <Text style={styles.statLabel}>Free Delivery</Text>
          </View>
        </View>
      </View>

      <View style={styles.features}>
        {[
          { i: 'bicycle-outline', t: 'Free Delivery', s: `Above Rs. ${FREE_DELIVERY_ABOVE.toLocaleString('en-PK')}` },
          { i: 'cash-outline', t: 'Cash on Delivery', s: 'Pay when it arrives' },
          { i: 'headset-outline', t: 'Support 24/7', s: 'Call or message us' },
        ].map((f) => (
          <View key={f.t} style={styles.feature}>
            <Ionicons name={f.i as any} size={22} color={colors.primary} />
            <Text style={styles.featureTitle}>{f.t}</Text>
            <Text style={styles.featureSub}>{f.s}</Text>
          </View>
        ))}
      </View>

      <PromoBanners
        products={products}
        coupons={coupons}
        onDeals={() => listRef.current?.scrollToOffset({ offset: y.current.deals, animated: true })}
        onCoupons={() => listRef.current?.scrollToOffset({ offset: y.current.coupons, animated: true })}
      />

      <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
        <SectionTitle eyebrow="EXPLORE OUR STORE" title="Shop by Category" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cats}>
        {[{ id: 'all', name: 'All', icon: '🛍️' } as Category, ...categories].map((c) => {
          const on = active === c.name;
          return (
            <Pressable key={c.id} onPress={() => setActive(c.name)} style={[styles.cat, on && styles.catOn]}>
              <Text style={styles.catIcon}>{c.icon || '📦'}</Text>
              <Text style={[styles.catName, on && { color: colors.primaryText }]}>{c.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View onLayout={(e) => { y.current.deals = e.nativeEvent.layout.y; }}>
        <DealsRow products={products} />
      </View>
      <View onLayout={(e) => { y.current.coupons = e.nativeEvent.layout.y; }}>
        <CouponsRow coupons={coupons} />
      </View>

      <View style={{ paddingHorizontal: 16, marginTop: 22 }}>
        <SectionTitle
          eyebrow="TOP PICKS"
          title="Featured Products"
          right={
            <Pressable onPress={() => router.push('/shop')}>
              <Text style={{ color: colors.primary, fontWeight: '700' }}>View all</Text>
            </Pressable>
          }
        />
      </View>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        ref={listRef}
        data={featured}
        keyExtractor={(p) => p.id}
        numColumns={2}
        ListHeaderComponent={Header}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ gap: 12, paddingBottom: 30 }}
        renderItem={({ item }) => (
          <View style={{ flex: 1 }}>
            <ProductCard product={item} />
          </View>
        )}
        ListEmptyComponent={<Text style={styles.none}>No products in this category yet.</Text>}
        ListFooterComponent={<RecentRow products={products} ids={recentIds} />}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  badge: { position: 'absolute', top: -6, right: -8, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: colors.danger, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  loginBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: colors.primary, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999 },
  loginText: { color: colors.primaryText, fontWeight: '800', fontSize: 13 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12 },
  brand: { color: '#fff', fontSize: 24, fontWeight: '900' },
  hero: { marginHorizontal: 16, padding: 20, borderRadius: radius.lg, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: '800', letterSpacing: 2 },
  heroTitle: { color: '#fff', fontSize: 34, fontWeight: '900', marginTop: 8, lineHeight: 40 },
  heroText: { color: colors.muted, fontSize: 14, marginTop: 10, lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 10, marginTop: 20 },
  stat: { flex: 1, backgroundColor: colors.surface2, borderRadius: radius.md, padding: 12 },
  statNum: { color: '#fff', fontSize: 16, fontWeight: '800' },
  statLabel: { color: colors.muted, fontSize: 11, marginTop: 2 },
  features: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, marginTop: 14 },
  feature: { flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 12, gap: 4 },
  featureTitle: { color: '#fff', fontSize: 12, fontWeight: '700', marginTop: 4 },
  featureSub: { color: colors.muted, fontSize: 11 },
  cats: { gap: 10, paddingHorizontal: 16 },
  cat: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 16, height: 44 },
  catOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  catIcon: { fontSize: 18 },
  catName: { color: '#fff', fontWeight: '700', fontSize: 14 },
  none: { color: colors.muted, textAlign: 'center', padding: 30 },
});
