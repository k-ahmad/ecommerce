import React, { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { api, money } from '@/lib/api';
import type { Order, PaymentMethod } from '@/lib/types';
import { Button, Empty, Field, SectionTitle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { useStoreSettings } from '@/lib/store';

export default function Checkout() {
  const { user } = useAuth();
  const cart = useCart();
  const { deliveryFee: DELIVERY_FEE, freeDeliveryAbove: FREE_DELIVERY_ABOVE } = useStoreSettings();
  const router = useRouter();
  const [form, setForm] = useState({ name: '', phone: '', city: '', address: '' });
  const [couponText, setCouponText] = useState('');
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [payment, setPayment] = useState('Cash on Delivery');
  const [tid, setTid] = useState('');
  const chosen = methods.find((m) => m.label === payment);

  useEffect(() => {
    api<{ methods: PaymentMethod[] }>('/settings/payment').then((r) => setMethods(r.data.methods)).catch(() => {});
  }, []);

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

  // If the cart changes, the coupon must be checked again
  useEffect(() => {
    setCoupon(null);
  }, [subtotal]);

  if (!user) {
    return (
      <Empty icon="lock-closed-outline" title="Please login" text="You need to login before placing an order."
        action={<Button title="Login" onPress={() => router.replace('/login')} style={{ marginTop: 14 }} />} />
    );
  }
  if (user.role !== 'customer') {
    return <Empty icon="shield-outline" title="Only customers can order" text="Orders cannot be placed from an admin account." />;
  }
  if (!items.length) {
    return (
      <Empty icon="bag-outline" title="No products selected" text="Select products from your cart."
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
      return Alert.alert('Missing details', 'Name, phone, city and address are required.');
    }
    if (payment !== 'Cash on Delivery' && tid.trim().length < 4) {
      return Alert.alert('Transaction ID', 'Please enter the transaction ID of your payment.');
    }
    setLoading(true);
    try {
      // The server checks price, stock and coupon itself
      await api<Order>('/orders', {
        method: 'POST',
        body: {
          customer: {
            name: form.name.trim(),
            phone: form.phone.trim(),
            city: form.city.trim(),
            address: form.address.trim(),
          },
          items: items.map((i) => ({ productId: i.id, quantity: i.quantity, size: i.size, color: i.color })),
          couponCode: coupon?.code,
          paymentMethod: payment,
          transactionId: tid.trim() || undefined,
        },
      });
      cart.removeOrdered(items.map((i) => i.id));
      Alert.alert('Order placed!', 'Thank you. You can view your order in "My Orders".');
      router.replace('/orders');
    } catch (e: any) {
      cart.refreshPrices();
      Alert.alert('Order failed', e.message);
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
              <Text style={styles.lineName} numberOfLines={1}>{i.name}{i.size ? ` (${i.size}` : ''}{i.color ? `${i.size ? ', ' : ' ('}${i.color}` : ''}{i.size || i.color ? ')' : ''} × {i.quantity}</Text>
              <Text style={styles.lineVal}>{money(i.price * i.quantity)}</Text>
            </View>
          ))}
          <View style={styles.divider} />
          <Row label="Subtotal" value={money(subtotal)} />
          {discount > 0 && <Row label={`Discount (${coupon?.code})`} value={`- ${money(discount)}`} green />}
          <Row label="Delivery" value={delivery === 0 ? 'Free' : money(delivery)} />
          <View style={styles.divider} />
          <Row label="Total" value={money(total)} big />
        </View>

        <View style={styles.box}>
          <Text style={styles.boxTitle}>Payment Method</Text>
          {['Cash on Delivery', ...methods.map((m) => m.label)].map((label) => (
            <Pressable key={label} style={styles.pay} onPress={() => setPayment(label)}>
              <Ionicons name={payment === label ? 'radio-button-on' : 'radio-button-off'} size={22} color={colors.primary} />
              <Text style={{ color: '#fff', fontWeight: '600', flex: 1 }}>{label}</Text>
            </Pressable>
          ))}
          {chosen && (
            <View style={styles.payBox}>
              <Text style={{ color: '#fff' }}>Send <Text style={{ fontWeight: '800', color: colors.primary }}>{money(total)}</Text> to:</Text>
              <Row label="Account title" value={chosen.accountTitle || '-'} />
              <Row label={chosen.key === 'bank' ? 'Account / IBAN' : 'Number'} value={chosen.accountNumber} />
              {!!chosen.instructions && <Text style={styles.cod}>{chosen.instructions}</Text>}
              <Field label="Transaction ID (TID)" value={tid} onChangeText={setTid} placeholder="TID of your payment" maxLength={40} />
              <Text style={styles.cod}>Your order is confirmed after we verify the payment.</Text>
            </View>
          )}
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
  pay: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  payBox: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: 12, marginTop: 8, gap: 4 },
  cod: { color: colors.muted, fontSize: 12, marginTop: 10 },
});
