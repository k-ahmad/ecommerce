import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { api } from '@/lib/api';
import type { Category, Product } from '@/lib/types';
import { Button, Field, Loading } from '@/components/ui';
import { pickAndUploadPhotos } from '@/lib/upload';
import { colors, radius } from '@/constants/theme';

const BADGES = ['', 'NEW', 'SALE', 'PREMIUM'];

export default function ProductForm() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const router = useRouter();
  const [categories, setCategories] = useState<Category[]>([]);
  const [ready, setReady] = useState(!id);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    name: '', category: '', price: '', oldPrice: '', stock: '', image: '', badge: '', description: '',
    images: '', sizes: '', colors: '',
  });
  const [uploading, setUploading] = useState(false);

  async function upload(gallery: boolean) {
    setUploading(true);
    try {
      const urls = await pickAndUploadPhotos(gallery);
      if (!urls.length) return;
      setF((cur) =>
        gallery
          ? { ...cur, images: [...cur.images.split('\n').map((u) => u.trim()).filter(Boolean), ...urls].slice(0, 6).join('\n') }
          : { ...cur, image: urls[0] },
      );
    } catch (e: any) {
      Alert.alert('Photo upload', e.message);
    } finally {
      setUploading(false);
    }
  }

  const set = (k: keyof typeof f) => (v: string) => setF((cur) => ({ ...cur, [k]: v }));

  useEffect(() => {
    api<Category[]>('/categories').then((r) => {
      setCategories(r.data);
      if (!id) setF((cur) => ({ ...cur, category: cur.category || r.data[0]?.name || '' }));
    }).catch(() => {});

    if (id) {
      api<Product>(`/products/${id}`)
        .then(({ data: p }) =>
          setF({
            name: p.name, category: p.category, price: String(p.price),
            oldPrice: p.oldPrice ? String(p.oldPrice) : '', stock: String(p.stock),
            image: p.image || '', badge: p.badge || '', description: p.description || '',
            images: (p.images || []).join('\n'), sizes: (p.sizes || []).join(', '), colors: (p.colors || []).join(', '),
          }),
        )
        .catch((e) => Alert.alert('Could not load product', e.message))
        .finally(() => setReady(true));
    }
  }, [id]);

  async function save() {
    if (!f.name.trim() || !f.category || !f.price.trim() || f.stock.trim() === '') {
      return Alert.alert('Missing details', 'Please enter name, category, price and stock.');
    }
    setSaving(true);
    try {
      const body = {
        name: f.name.trim(),
        category: f.category,
        price: Number(f.price),
        oldPrice: f.oldPrice.trim() ? Number(f.oldPrice) : null,
        stock: Number(f.stock),
        image: f.image.trim(),
        images: f.images.split('\n').map((u) => u.trim()).filter(Boolean),
        sizes: f.sizes.split(',').map((v) => v.trim()).filter(Boolean),
        colors: f.colors.split(',').map((v) => v.trim()).filter(Boolean),
        badge: f.badge,
        description: f.description.trim(),
      };
      if (id) await api(`/products/${id}`, { method: 'PUT', body });
      else await api('/products', { method: 'POST', body });
      router.back();
    } catch (e: any) {
      Alert.alert('Could not save', e.message);
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <Loading />;

  return (
    <>
      <Stack.Screen options={{ title: id ? 'Edit Product' : 'New Product' }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
          <Field label="Product Name" value={f.name} onChangeText={set('name')} autoCapitalize="words" />

          <Text style={styles.label}>Category</Text>
          <View style={styles.chips}>
            {categories.map((c) => (
              <Pressable key={c.id} onPress={() => set('category')(c.name)} style={[styles.chip, f.category === c.name && styles.chipOn]}>
                <Text style={[styles.chipText, f.category === c.name && { color: colors.primaryText }]}>{c.name}</Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}><Field label="Price (Rs.)" value={f.price} onChangeText={set('price')} keyboardType="numeric" /></View>
            <View style={{ flex: 1 }}><Field label="Old Price (optional)" value={f.oldPrice} onChangeText={set('oldPrice')} keyboardType="numeric" /></View>
          </View>
          <Field label="Stock" value={f.stock} onChangeText={set('stock')} keyboardType="number-pad" />
          <Field label="Image URL (https://...)" value={f.image} onChangeText={set('image')} keyboardType="url" />
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
            <Button title={uploading ? 'Uploading...' : 'Upload main photo'} variant="outline" icon="image-outline" style={{ flex: 1 }} loading={uploading}
              onPress={() => upload(false)} />
            <Button title="Upload gallery" variant="outline" icon="images-outline" style={{ flex: 1 }} loading={uploading}
              onPress={() => upload(true)} />
          </View>
          <Field label="More gallery images (one URL per line, up to 6)" value={f.images} onChangeText={set('images')} multiline autoCapitalize="none" />
          <Field label="Sizes (comma separated, optional, e.g. S, M, L)" value={f.sizes} onChangeText={set('sizes')} autoCapitalize="characters" />
          <Field label="Colours (comma separated, optional, e.g. Black, Blue)" value={f.colors} onChangeText={set('colors')} autoCapitalize="words" />

          <Text style={styles.label}>Badge</Text>
          <View style={[styles.chips, { marginBottom: 14 }]}>
            {BADGES.map((b) => (
              <Pressable key={b || 'none'} onPress={() => set('badge')(b)} style={[styles.chip, f.badge === b && styles.chipOn]}>
                <Text style={[styles.chipText, f.badge === b && { color: colors.primaryText }]}>{b || 'None'}</Text>
              </Pressable>
            ))}
          </View>

          <Field label="Description" value={f.description} onChangeText={set('description')} multiline autoCapitalize="sentences" />
          <Button title={id ? 'Save Changes' : 'Add Product'} onPress={save} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 13, marginBottom: 7 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  chip: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, height: 38, justifyContent: 'center' },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});
