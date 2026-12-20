import React, { useEffect, useRef, useState } from 'react';
import { Alert, FlatList, Linking, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import { WHATSAPP_NUMBER } from '@/constants/store';

export default function ProductDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const cart = useCart();
  const wish = useWishlist();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [slide, setSlide] = useState(0);
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');
  const [optionError, setOptionError] = useState('');
  const { width } = useWindowDimensions();
  const gallery = useRef<FlatList<string>>(null);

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
  const photos = [product.image, ...(product.images || [])].filter(
    (u, i, list): u is string => !!u && list.indexOf(u) === i,
  );
  const sizes = product.sizes || [];
  const colorList = product.colors || [];

  function addToCart() {
    if (sizes.length && !size) return setOptionError('Please select a size.');
    if (colorList.length && !color) return setOptionError('Please select a colour.');
    setOptionError('');
    cart.add({ ...product, size, color });
  }

  function openWhatsApp() {
    const text = `Hello NovaStore, I am interested in "${product.name}" (${money(product.price)}).`;
    Linking.openURL(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`).catch(() =>
      Alert.alert('WhatsApp not available', 'Please install WhatsApp or call us from the Contact page.'),
    );
  }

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
        {photos.length ? (
          <View>
            <FlatList
              ref={gallery}
              data={photos}
              keyExtractor={(u) => u}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / width))}
              renderItem={({ item: uri }) => (
                <Image source={{ uri }} style={{ width, height: width, backgroundColor: colors.surface2 }} contentFit="cover" transition={200} />
              )}
            />
            {photos.length > 1 && (
              <View style={styles.dots}>
                {photos.map((u, i) => (
                  <View key={u} style={[styles.dot, i === slide && styles.dotOn]} />
                ))}
              </View>
            )}
            {photos.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, padding: 12 }}>
                {photos.map((u, i) => (
                  <Pressable
                    key={u}
                    onPress={() => {
                      setSlide(i);
                      gallery.current?.scrollToIndex({ index: i, animated: true });
                    }}
                  >
                    <Image source={{ uri: u }} style={[styles.thumb, i === slide && { borderColor: colors.primary }]} contentFit="cover" />
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </View>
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

          {sizes.length > 0 && (
            <View style={{ marginTop: 6 }}>
              <Text style={styles.optLabel}>Size{size ? `: ${size}` : ''}</Text>
              <View style={styles.optRow}>
                {sizes.map((v) => (
                  <Pressable key={v} onPress={() => { setSize(v); setOptionError(''); }} style={[styles.opt, size === v && styles.optOn]}>
                    <Text style={[styles.optText, size === v && { color: colors.primaryText }]}>{v}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {colorList.length > 0 && (
            <View style={{ marginTop: 6 }}>
              <Text style={styles.optLabel}>Colour{color ? `: ${color}` : ''}</Text>
              <View style={styles.optRow}>
                {colorList.map((v) => (
                  <Pressable key={v} onPress={() => { setColor(v); setOptionError(''); }} style={[styles.opt, color === v && styles.optOn]}>
                    <Text style={[styles.optText, color === v && { color: colors.primaryText }]}>{v}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
          {!!optionError && <Text style={{ color: colors.danger, fontWeight: '600' }}>{optionError}</Text>}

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
          onPress={addToCart}
          style={{ flex: 1 }}
        />
        <Pressable style={styles.wa} onPress={openWhatsApp} accessibilityLabel="Chat on WhatsApp">
          <Ionicons name="logo-whatsapp" size={26} color="#0b1f12" />
        </Pressable>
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
  dots: { position: 'absolute', top: undefined, bottom: 92, left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.45)' },
  dotOn: { backgroundColor: colors.primary, width: 18 },
  thumb: { width: 60, height: 60, borderRadius: 10, borderWidth: 2, borderColor: colors.border },
  optLabel: { color: '#fff', fontWeight: '700', marginBottom: 8 },
  optRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opt: { minWidth: 46, height: 40, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  optOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  optText: { color: '#fff', fontWeight: '700' },
  wa: { width: 54, height: 54, marginLeft: 10, borderRadius: radius.md, backgroundColor: '#25d366', alignItems: 'center', justifyContent: 'center' },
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
