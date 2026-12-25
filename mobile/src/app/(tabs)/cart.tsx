import React from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { Button, Empty } from '@/components/ui';
import { money } from '@/lib/api';
import { colors, radius } from '@/constants/theme';
import { useStoreSettings } from '@/lib/store';

export default function Cart() {
  const { user } = useAuth();
  const cart = useCart();
  const { deliveryFee: DELIVERY_FEE, freeDeliveryAbove: FREE_DELIVERY_ABOVE } = useStoreSettings();
  const router = useRouter();

  if (!user) {
    return (
      <Empty
        icon="bag-outline"
        title="Please login"
        text="Login first to view your cart or add items to it."
        action={<Button title="Login" onPress={() => router.push('/login')} style={{ marginTop: 14, alignSelf: 'stretch' }} />}
      />
    );
  }

  if (!cart.items.length) {
    return (
      <Empty
        icon="bag-outline"
        title="Your cart is empty"
        text="Add products and they will show up here."
        action={<Button title="Shop Now" onPress={() => router.push('/shop')} style={{ marginTop: 14 }} />}
      />
    );
  }

  const subtotal = cart.selected.reduce((s, i) => s + i.price * i.quantity, 0);
  const delivery = subtotal === 0 ? 0 : subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
  const allOn = cart.items.every((i) => i.selected);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={cart.items}
        keyExtractor={(i) => i.id}
        contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 24 }}
        ListHeaderComponent={
          <Pressable style={styles.selectAll} onPress={cart.toggleAll}>
            <Ionicons name={allOn ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
            <Text style={styles.selectText}>Select All Products</Text>
            <Text style={styles.selectCount}>
              {cart.selected.length} of {cart.items.length}
            </Text>
          </Pressable>
        }
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Pressable onPress={() => cart.toggle(item.id)}>
              <Ionicons name={item.selected ? 'checkbox' : 'square-outline'} size={24} color={colors.primary} />
            </Pressable>
            <Pressable onPress={() => router.push({ pathname: '/product/[id]', params: { id: item.id } })}>
              {item.image ? (
                <Image source={{ uri: item.image }} style={styles.img} contentFit="cover" />
              ) : (
                <View style={[styles.img, { backgroundColor: colors.surface2 }]} />
              )}
            </Pressable>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.name} numberOfLines={2}>{item.name}</Text>
              {!!(item.size || item.color) && (
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {[(item.size && `Size: ${item.size}`), (item.color && `Colour: ${item.color}`)].filter(Boolean).join(' · ')}
                </Text>
              )}
              <Text style={styles.price}>{money(item.price)}</Text>
              <View style={styles.qtyRow}>
                <Pressable
                  style={styles.qtyBtn}
                  onPress={() => (item.quantity <= 1 ? cart.remove(item.id) : cart.setQuantity(item.id, item.quantity - 1))}
                >
                  <Ionicons name="remove" size={18} color="#fff" />
                </Pressable>
                <Text style={styles.qty}>{item.quantity}</Text>
                <Pressable style={styles.qtyBtn} onPress={() => cart.setQuantity(item.id, item.quantity + 1)}>
                  <Ionicons name="add" size={18} color="#fff" />
                </Pressable>
              </View>
            </View>
            <Pressable
              hitSlop={10}
              onPress={() =>
                Alert.alert('Remove?', `Remove ${item.name} from your cart?`, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Remove', style: 'destructive', onPress: () => cart.remove(item.id) },
                ])
              }
            >
              <Ionicons name="trash-outline" size={21} color={colors.danger} />
            </Pressable>
          </View>
        )}
      />

      <View style={styles.summary}>
        {subtotal > 0 && (
          <View style={styles.freeBox}>
            <Text style={{ color: '#fff', fontSize: 13 }}>
              {subtotal >= FREE_DELIVERY_ABOVE
                ? 'You get free delivery on this order.'
                : `Add ${money(FREE_DELIVERY_ABOVE - subtotal)} more for free delivery.`}
            </Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (subtotal / FREE_DELIVERY_ABOVE) * 100)}%` }]} />
            </View>
          </View>
        )}
        <Row label="Selected Products" value={String(cart.selected.length)} />
        <Row label="Subtotal" value={money(subtotal)} />
        <Row label="Delivery" value={delivery === 0 ? 'Free' : money(delivery)} />
        <View style={styles.divider} />
        <Row label="Total" value={money(subtotal + delivery)} big />
        <Button
          title="Proceed to Checkout"
          disabled={cart.selected.length === 0}
          onPress={() => router.push('/checkout')}
          style={{ marginTop: 12 }}
        />
      </View>
    </View>
  );
}

function Row({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, big && { color: '#fff', fontSize: 17, fontWeight: '700' }]}>{label}</Text>
      <Text style={[styles.rowValue, big && { color: colors.primary, fontSize: 19 }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  selectAll: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, padding: 14,
  },
  selectText: { flex: 1, color: '#fff', fontSize: 15, fontWeight: '600' },
  selectCount: { color: colors.muted, fontSize: 13 },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.surface,
    borderColor: colors.border, borderWidth: 1, borderRadius: radius.lg, padding: 12,
  },
  img: { width: 74, height: 74, borderRadius: 12 },
  name: { color: '#fff', fontSize: 14, fontWeight: '600' },
  price: { color: colors.primary, fontWeight: '800', fontSize: 15 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  qtyBtn: {
    width: 32, height: 32, borderRadius: 9, backgroundColor: colors.surface2,
    borderColor: colors.border, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  qty: { color: '#fff', fontWeight: '700', fontSize: 15, minWidth: 18, textAlign: 'center' },
  summary: {
    backgroundColor: colors.surface, borderTopColor: colors.border, borderTopWidth: 1,
    padding: 16, paddingBottom: 18,
  },
  freeBox: { backgroundColor: colors.surface2, borderRadius: radius.md, padding: 12, gap: 8, marginBottom: 8 },
  track: { height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: colors.primary, borderRadius: 3 },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  rowLabel: { color: colors.muted, fontSize: 14 },
  rowValue: { color: '#fff', fontSize: 14, fontWeight: '700' },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 6 },
});
