import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { colors, radius } from '@/constants/theme';
import { money } from '@/lib/api';
import type { Product } from '@/lib/types';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { discountPercent } from '@/lib/pricing';

const REAL_BADGES = ['NEW', 'SALE', 'PREMIUM'];

export function ProductCard({ product }: { product: Product }) {
  const router = useRouter();
  const cart = useCart();
  const wish = useWishlist();
  const liked = wish.has(product.id);
  const reviewed = Number(product.reviewCount) > 0;
  const discount = discountPercent(product);

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push({ pathname: '/product/[id]', params: { id: product.id } })}
    >
      <View style={styles.imageWrap}>
        {product.image ? (
          <Image source={{ uri: product.image }} style={styles.image} contentFit="cover" transition={150} />
        ) : (
          <View style={[styles.image, styles.noImage]}>
            <Ionicons name="image-outline" size={34} color={colors.muted} />
          </View>
        )}
        {discount > 0 ? (
          <View style={[styles.badge, styles.badgeSale]}>
            <Text style={[styles.badgeText, { color: '#fff' }]}>-{discount}%</Text>
          </View>
        ) : (
          REAL_BADGES.includes(product.badge || '') && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{product.badge}</Text>
            </View>
          )
        )}
        <Pressable style={styles.heart} onPress={() => wish.toggle(product.id)} hitSlop={8}>
          <Ionicons
            name={liked ? 'heart' : 'heart-outline'}
            size={19}
            color={liked ? colors.danger : '#fff'}
          />
        </Pressable>
        {product.stock <= 0 && (
          <View style={styles.sold}>
            <Text style={styles.soldText}>Out of stock</Text>
          </View>
        )}
      </View>

      <View style={styles.info}>
        <Text style={styles.category} numberOfLines={1}>{product.category}</Text>
        <Text style={styles.name} numberOfLines={2}>{product.name}</Text>
        <View style={styles.ratingRow}>
          {reviewed ? (
            <>
              <Ionicons name="star" size={13} color={colors.primary} />
              <Text style={styles.rating}>{product.rating}</Text>
            </>
          ) : (
            <Text style={styles.rating}>No reviews yet</Text>
          )}
        </View>
        <View style={styles.bottom}>
          <View>
            <Text style={styles.price}>{money(product.price)}</Text>
            {discount > 0 && <Text style={styles.oldPrice}>{money(product.oldPrice ?? 0)}</Text>}
          </View>
          <Pressable
            style={[styles.add, product.stock <= 0 && { opacity: 0.4 }]}
            onPress={() => cart.add(product)}
            hitSlop={6}
          >
            <Ionicons name="bag-add-outline" size={18} color={colors.primaryText} />
          </Pressable>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1, backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
    borderRadius: radius.lg, overflow: 'hidden',
  },
  imageWrap: { aspectRatio: 1, backgroundColor: colors.surface2 },
  image: { width: '100%', height: '100%' },
  noImage: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute', top: 10, left: 10, backgroundColor: colors.primary,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill,
  },
  badgeSale: { backgroundColor: colors.danger },
  badgeText: { color: colors.primaryText, fontSize: 10, fontWeight: '800' },
  heart: {
    position: 'absolute', top: 8, right: 8, width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'center', justifyContent: 'center',
  },
  sold: {
    position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: 'rgba(0,0,0,0.7)',
    paddingVertical: 6, alignItems: 'center',
  },
  soldText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  info: { padding: 12, gap: 3 },
  category: { color: colors.primary, fontSize: 11, fontWeight: '700' },
  name: { color: '#fff', fontSize: 14, fontWeight: '600', minHeight: 38 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  rating: { color: colors.muted, fontSize: 12 },
  bottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  price: { color: '#fff', fontSize: 15, fontWeight: '800' },
  oldPrice: { color: colors.muted, fontSize: 11, textDecorationLine: 'line-through', marginTop: 1 },
  add: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
});
