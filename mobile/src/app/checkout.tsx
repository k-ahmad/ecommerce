import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { api, money } from '@/lib/api';
import type { Order } from '@/lib/types';
import { Button, Empty, Field, SectionTitle } from '@/components/ui';
import { colors, DELIVERY_FEE, FREE_DELIVERY_ABOVE, radius } from '@/constants/theme';

export default function Checkout() {
  const { user } = useAuth();
  const cart = useCart();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', phone: '', city: '', address: '' });
  const [couponText, setCouponText] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setForm((f) => ({
        name: f.name || user.name || '',
        phone: f.phone || user.phone || '',
        city: f.city || user.city || '',
        address: f.address || user.address || '',
      }));
    }
  }, [user]);

  const items = cart.selected;
  const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
  const discount = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const delivery = subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const total = Math.max(0, subtotal - discount) + delivery;

  // Cart badle to coupon dobara check karna parega
  useEffect(() => {
    setCoupon(null);
  }, [subtotal]);

  if (!user) {
    return (
      <Empty icon="lock-closed-outline" title="Login karein" text="Order dene se pehle login karna zaroori hai."
        action={<Button title="Login" onPress={() => router.replace('/login')} style={{ marginTop: 14 }} />} />
    );
  }
  if (user.role !== 'customer') {
    return <Empty icon="shield-outline" title="Sirf customers order de sakte hain" text="Admin account se order nahi hota." />;
  }
  if (!items.length) {
    return (
      <Empty icon="bag-outline" title="Koi product select nahi" text="Cart mein se products select karein."
        action={<Button title="Back to Cart" onPress={() => router.replace('/cart')} style={{ marginTop: 14 }} />} />
    );
  }

  async function applyCoupon() {
    if (!couponText.trim()) return;
    setCouponLoading(true);
    try {
      const { data } = await api<{ code: string; discount: number }>('/coupons/validate', {
        method: 'POST',
        body: { code: couponText.trim(), subtotal },
      });
      setCoupon({ code: data.code, discount: data.discount });
    } catch (e: any) {
      setCoupon(null);
      Alert.alert('Coupon', e.message);
    } finally {
      setCouponLoading(false);
    }
  }

  async function placeOrder() {
    if (!form.name.trim() || !form.phone.trim() || !form.city.trim() || !form.address.trim()) {
      return Alert.alert('Details poori karein', 'Naam, phone, city aur address zaroori hain.');
    }
    setLoading(true);
    try {
      // Qeemat, stock aur coupon sab server khud check karta hai
      await api<Order>('/orders', {
        method: 'POST',
        body: {
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            city: form.city.trim(),
            address: form.address.trim(),
          },
          items: items.map((i) => ({ productId: i.id, quantity: i.quantity })),
          couponCode: coupon?.code,
        },
      });
      cart.removeOrdered(items.map((i) => i.id));
      Alert.alert('Order place ho gaya!', 'Shukriya. Aap apna order "My Orders" mein dekh sakte hain.');
      router.replace('/orders');
    } catch (e: any) {
      cart.refreshPrices();
      Alert.alert('Order nahi hua', e.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <SectionTitle eyebrow="DELIVERY" title="Delivery Details" />
        <Field label="Full Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} autoCapitalize="words" />
        <Field label="Phone" value={form.phone} onChangeText={(v) => setForm({ ...form, phone: v })} keyboardType="phone-pad" />
        <Field label="City" value={form.city} onChangeText={(v) => setForm({ ...form, city: v })} autoCapitalize="words" />
        <Field label="Full Address" value={form.address} onChangeText={(v) => setForm({ ...form, address: v })} multiline autoCapitalize="sentences" />

        <Text style={styles.sub}>Coupon code</Text>
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field placeholder="e.g. NOVA10" value={couponText} onChangeText={(v) => setCouponText(v.toUpperCase())} autoCapitalize="characters" />
          </View>
          <Button title={coupon ? 'Applied' : 'Apply'} variant="outline" onPress={applyCoupon} loading={couponLoading} style={{ height: 52 }} />
        </View>

        <View style={styles.box}>
          <Text style={styles.boxTitle}>Order Summary</Text>
          {items.map((i) => (
            <View key={i.id} style={styles.line}>
              <Text style={styles.lineName} numberOfLines={1}>{i.name} × {i.quantity}</Text>
              <Text style={styles.lineVal}>{money(i.price * i.quantity)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <Row label="Subtotal" value={money(subtotal)} />
          {discount > 0 && <Row label={`Discount (${coupon?.code})`} value={`- ${money(discount)}`} green />}
          <Row label="Delivery" value={delivery === 0 ? 'Free' : money(delivery)} />
          <View style={styles.divider} />
          <Row label="Total" value={money(total)} big />
          <Text style={styles.cod}>Payment: Cash on Delivery</Text>
        </View>

        <Button title="Place Order" icon="checkmark-circle-outline" onPress={placeOrder} loading={loading} style={{ marginTop: 18 }} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Row({ label, value, big, green }: { label: string; value: string; big?: boolean; green?: boolean }) {
  return (
    <View style={styles.line}>
      <Text style={[styles.lineName, big && { color: '#fff', fontWeight: '700', fontSize: 17 }]}>{label}</Text>
      <Text style={[styles.lineVal, big && { color: colors.primary, fontSize: 19 }, green && { color: colors.success }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  sub: { color: colors.muted, fontSize: 13, marginBottom: 7 },
  box: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 16, marginTop: 10 },
  boxTitle: { color: '#fff', fontSize: 17, fontWeight: '800', marginBottom: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, gap: 10 },
  lineName: { color: colors.muted, fontSize: 14, flex: 1 },
  lineVal: { color: '#fff', fontSize: 14, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  cod: { color: colors.muted, fontSize: 12, marginTop: 10 },
});
