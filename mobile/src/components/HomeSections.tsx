// Home screen sections: promo banners, hot deals, coupons, recently viewed.

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius } from '@/constants/theme';
import { useStoreSettings } from '@/lib/store';
import { money } from '@/lib/api';
import { couponLabel, discountPercent } from '@/lib/pricing';
import type { Coupon, Product } from '@/lib/types';
import { ProductCard } from '@/components/ProductCard';
import { SectionTitle } from '@/components/ui';
import { useToast } from '@/context/ToastContext';

type Slide = {
  key: string;
  icon: keyof typeof Ionicons.glyphMap;
  tag: string;
  title: string;
  text: string;
  cta: string;
  accent: string;
  bg: string;
  go: () => void;
};

/* ---------------- PROMO BANNERS ---------------- */

export function PromoBanners({ products, coupons, onDeals, onCoupons }: {
  products: Product[];
  coupons: Coupon[];
  onDeals: () => void;
  onCoupons: () => void;
}) {
  const router = useRouter();
  const { freeDeliveryAbove: FREE_DELIVERY_ABOVE } = useStoreSettings();
  const { width } = useWindowDimensions();
  const slideW = width - 32;
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [index, setIndex] = useState(0);
  const touching = useRef(false);

  const slides = useMemo<Slide[]>(() => {
    const list: Slide[] = [{
      key: 'delivery', icon: 'bicycle-outline', tag: 'FREE DELIVERY',
      title: `Free delivery above ${money(FREE_DELIVERY_ABOVE)}`,
      text: 'Cash on Delivery is available on every order.',
      cta: 'Shop now', accent: colors.primary, bg: '#141c09', go: () => router.push('/shop'),
    }];
    const c = coupons[0];
    if (c) {
      list.push({
        key: 'coupon', icon: 'ticket-outline', tag: 'COUPON OFFER',
        title: c.type === 'percentage' ? `Get ${c.value}% off with ${c.code}` : `Get ${money(c.value)} off with ${c.code}`,
        text: c.minOrder ? `On orders above ${money(c.minOrder)}.` : 'Enter the code at checkout.',
        cta: 'See coupons', accent: '#a78bfa', bg: '#1a1230', go: onCoupons,
      });
    }
    const onSale = products.filter((p) => discountPercent(p) > 0);
    if (onSale.length) {
      const best = Math.max(...onSale.map(discountPercent));
      list.push({
        key: 'sale', icon: 'flame-outline', tag: 'HOT DEALS',
        title: `Up to ${best}% off on ${onSale.length} product${onSale.length > 1 ? 's' : ''}`,
        text: 'Limited stock. Grab your favourites.',
        cta: 'View deals', accent: '#fb923c', bg: '#26150a', go: onDeals,
      });
    }
    return list;
  }, [products, coupons, router, onDeals, onCoupons, FREE_DELIVERY_ABOVE]);

  // Auto-advance every 5 seconds (paused while the user is touching the banner)
  useEffect(() => {
    if (slides.length < 2) return undefined;
    const t = setInterval(() => {
      if (touching.current) return;
      setIndex((i) => {
        const next = (i + 1) % slides.length;
        ref.current?.scrollTo({ x: next * (slideW + 12), animated: true });
        return next;
      });
    }, 5000);
    return () => clearInterval(t);
  }, [slides.length, slideW]);

  function onEnd(e: NativeSyntheticEvent<NativeScrollEvent>) {
    touching.current = false;
    setIndex(Math.round(e.nativeEvent.contentOffset.x / (slideW + 12)));
  }

  return (
    <View style={{ marginTop: 14 }}>
      <ScrollView
        ref={ref}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={slideW + 12}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}
        onScrollBeginDrag={() => { touching.current = true; }}
        onMomentumScrollEnd={onEnd}
      >
        {slides.map((s) => (
          <Pressable key={s.key} onPress={s.go} style={[styles.banner, { width: slideW, backgroundColor: s.bg }]}>
            <View style={[styles.glow, { backgroundColor: s.accent }]} />
            <View style={styles.tagRow}>
              <Ionicons name={s.icon} size={16} color={s.accent} />
              <Text style={[styles.tag, { color: s.accent }]}>{s.tag}</Text>
            </View>
            <Text style={styles.bannerTitle}>{s.title}</Text>
            <Text style={styles.bannerText}>{s.text}</Text>
            <View style={[styles.cta, { backgroundColor: s.accent }]}>
              <Text style={styles.ctaText}>{s.cta}</Text>
              <Ionicons name="arrow-forward" size={15} color="#111" />
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {slides.length > 1 && (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />
          ))}
        </View>
      )}
    </View>
  );
}

/* ---------------- PRODUCT ROWS (deals, recently viewed) ---------------- */

function ProductRow({ items }: { items: Product[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
      {items.map((p) => (
        <View key={p.id} style={{ width: 170 }}>
          <ProductCard product={p} />
        </View>
      ))}
    </ScrollView>
  );
}

export function DealsRow({ products }: { products: Product[] }) {
  const deals = products
    .filter((p) => discountPercent(p) > 0 && p.stock > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a))
    .slice(0, 8);
  if (!deals.length) return null;

  return (
    <View style={{ marginTop: 22 }}>
      <View style={styles.pad}>
        <SectionTitle eyebrow="LIMITED TIME" title="Hot Deals" />
      </View>
      <ProductRow items={deals} />
    </View>
  );
}

export function RecentRow({ products, ids }: { products: Product[]; ids: string[] }) {
  const items = ids
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p)
    .slice(0, 8);
  if (!items.length) return null;

  return (
    <View style={{ marginTop: 22 }}>
      <View style={styles.pad}>
        <SectionTitle eyebrow="PICK UP WHERE YOU LEFT OFF" title="Recently Viewed" />
      </View>
      <ProductRow items={items} />
    </View>
  );
}

/* ---------------- COUPONS ---------------- */

export function CouponsRow({ coupons }: { coupons: Coupon[] }) {
  const toast = useToast();
  if (!coupons.length) return null;

  return (
    <View style={{ marginTop: 22 }}>
      <View style={styles.pad}>
        <SectionTitle eyebrow="SAVE MORE" title="Offers & Coupons" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
        {coupons.map((c) => (
          <Pressable
            key={c.code}
            style={styles.coupon}
            onPress={() => toast({ title: `Code ${c.code}`, text: 'Enter it in your cart or at checkout.' })}
          >
            <Text style={styles.couponValue}>{couponLabel(c)}</Text>
            <Text style={styles.couponSub}>
              {c.minOrder ? `On orders above ${money(c.minOrder)}` : 'On any order'}
            </Text>
            <View style={styles.codeBox}>
              <Text style={styles.codeText}>{c.code}</Text>
            </View>
            {!!c.expiry && <Text style={styles.couponSub}>Valid until {c.expiry}</Text>}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  pad: { paddingHorizontal: 16 },
  banner: { borderRadius: radius.lg, padding: 20, minHeight: 170, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, justifyContent: 'center' },
  glow: { position: 'absolute', right: -60, top: -60, width: 170, height: 170, borderRadius: 85, opacity: 0.18 },
  tagRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tag: { fontSize: 11, fontWeight: '800', letterSpacing: 1.5 },
  bannerTitle: { color: '#fff', fontSize: 22, fontWeight: '900', marginTop: 8, lineHeight: 28 },
  bannerText: { color: colors.muted, fontSize: 13, marginTop: 6 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 9, borderRadius: radius.pill, marginTop: 14 },
  ctaText: { color: '#111', fontWeight: '800', fontSize: 13 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.border },
  dotOn: { width: 20, backgroundColor: colors.primary },
  coupon: { width: 220, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 16, gap: 6 },
  couponValue: { color: colors.primary, fontSize: 24, fontWeight: '900' },
  couponSub: { color: colors.muted, fontSize: 12 },
  codeBox: { alignSelf: 'flex-start', borderWidth: 1, borderStyle: 'dashed', borderColor: colors.primary, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 6, marginVertical: 4 },
  codeText: { color: '#fff', fontWeight: '800', letterSpacing: 1.5 },
});
