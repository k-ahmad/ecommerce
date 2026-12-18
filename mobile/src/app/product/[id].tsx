import React, { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { api, money } from '@/lib/api';
import type { Product, Review } from '@/lib/types';
import { useFetch } from '@/lib/useFetch';
import { addRecent } from '@/lib/recent';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { Button, ErrorBox, Field, Loading, SectionTitle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';

export default function ProductDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);

  // Remember this product for "Recently Viewed" on the Home screen
  useEffect(() => {
    if (id) addRecent(String(id));
  }, [id]);

  const { data, loading, error, retry, reload } = useFetch(async () => {
    const [p, r] = await Promise.all([
      api<Product>(`/products/${id}`),
      api<Review[]>(`/products/${id}/reviews`),
    ]);
    return { product: p.data, reviews: r.data };
  }, [id]);

  if (loading && !data) return <Loading />;
  if (error || !data) return <ErrorBox message={error || 'Product not found.'} onRetry={retry} />;

  const { product, reviews } = data;
  const liked = wish.has(product.id);
  const avg = reviews.length ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length : 0;
  const discount = product.oldPrice && product.oldPrice > product.price
    ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
    : 0;
  const mine = user ? reviews.find((r) => (r as any).user_id === user.id) : undefined;

  async function sendReview() {
    if (!user) return router.push('/login');
    if (!rating) return Alert.alert('Select a rating', 'Please choose 1 to 5 stars first.');
    setSending(true);
    try {
      await api(`/products/${product.id}/reviews`, { method: 'POST', body: { rating, comment } });
      setRating(0);
      setComment('');
      await reload();
    } catch (e: any) {
      Alert.alert('Could not submit review', e.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable onPress={() => wish.toggle(product.id)} hitSlop={10}>
              <Ionicons name={liked ? 'heart' : 'heart-outline'} size={24} color={liked ? colors.danger : '#fff'} />
            </Pressable>
          ),
        }}
      />
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 130 }} keyboardShouldPersistTaps="handled">
        {product.image ? (
          <Image source={{ uri: product.image }} style={styles.image} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.image, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface2 }]}>
            <Ionicons name="image-outline" size={50} color={colors.muted} />
          </View>
        )}

        <View style={{ padding: 16, gap: 8 }}>
          <Text style={styles.category}>{product.category}</Text>
          <Text style={styles.name}>{product.name}</Text>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {reviews.length ? (
              <>
                <Ionicons name="star" size={16} color={colors.primary} />
                <Text style={styles.muted}>{avg.toFixed(1)} ({reviews.length} reviews)</Text>
              </>
            ) : (
              <Text style={styles.muted}>No reviews yet</Text>
            )}
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
            <Text style={styles.price}>{money(product.price)}</Text>
            {discount > 0 && (
              <>
                <Text style={styles.old}>{money(product.oldPrice!)}</Text>
                <Text style={styles.off}>{discount}% OFF</Text>
              </>
            )}
          </View>

          <Text style={{ color: product.stock > 0 ? colors.success : colors.danger, fontWeight: '700' }}>
            {product.stock > 0 ? (product.stock <= 5 ? `Only ${product.stock} left` : 'In stock') : 'Out of stock'}
          </Text>

          {!!product.description && <Text style={styles.desc}>{product.description}</Text>}

          <View style={styles.perks}>
            <Perk icon="cash-outline" text="Cash on Delivery" />
            <Perk icon="bicycle-outline" text="Free delivery above Rs. 5,000" />
          </View>
        </View>

        <View style={{ paddingHorizontal: 16, marginTop: 10 }}>
          <SectionTitle eyebrow="FEEDBACK" title={`Reviews (${reviews.length})`} />

          {reviews.map((r) => (
            <View key={r.id} style={styles.review}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Text style={{ color: '#fff', fontWeight: '700' }}>{r.userName}</Text>
                <View style={{ flexDirection: 'row' }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Ionicons key={n} name={n <= r.rating ? 'star' : 'star-outline'} size={14} color={colors.primary} />
                  ))}
                </View>
              </View>
              {!!r.comment && <Text style={{ color: colors.muted, marginTop: 6 }}>{r.comment}</Text>}
            </View>
          ))}

          {!mine && (
            <View style={[styles.review, { marginTop: 8 }]}>
              <Text style={{ color: '#fff', fontWeight: '700', marginBottom: 10 }}>Write a review</Text>
              <View style={{ flexDirection: 'row', gap: 6, marginBottom: 12 }}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <Pressable key={n} onPress={() => setRating(n)} hitSlop={4}>
                    <Ionicons name={n <= rating ? 'star' : 'star-outline'} size={30} color={colors.primary} />
                  </Pressable>
                ))}
              </View>
              <Field placeholder="Write your review (optional)" value={comment} onChangeText={setComment} multiline autoCapitalize="sentences" />
              <Button title={user ? 'Submit Review' : 'Login to review'} onPress={sendReview} loading={sending} />
            </View>
          )}
        </View>
      </ScrollView>

      <View style={styles.bar}>
        <Button
          title={product.stock > 0 ? 'Add to Cart' : 'Out of Stock'}
          icon="bag-add-outline"
          disabled={product.stock <= 0}
          onPress={() => cart.add(product)}
          style={{ flex: 1 }}
        />
      </View>
    </>
  );
}

function Perk({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={{ color: '#fff', fontSize: 14 }}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 1, backgroundColor: colors.surface2 },
  category: { color: colors.primary, fontSize: 12, fontWeight: '800', letterSpacing: 1 },
  name: { color: '#fff', fontSize: 24, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13 },
  price: { color: colors.primary, fontSize: 28, fontWeight: '900' },
  old: { color: colors.muted, fontSize: 16, textDecorationLine: 'line-through' },
  off: { color: colors.success, fontSize: 13, fontWeight: '800' },
  desc: { color: '#cfcfd8', fontSize: 15, lineHeight: 23, marginTop: 8 },
  perks: {
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md,
    padding: 14, gap: 12, marginTop: 12,
  },
  review: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 14, marginBottom: 10 },
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', padding: 16, paddingBottom: 24,
    backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1,
  },
});
