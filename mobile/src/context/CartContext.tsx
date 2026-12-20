import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { api } from '@/lib/api';
import type { CartItem, Product } from '@/lib/types';

type CartState = {
  items: CartItem[];
  selected: CartItem[];
  count: number;
  add: (p: Product & { size?: string; color?: string }) => void;
  setQuantity: (id: string, qty: number) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  toggleAll: () => void;
  removeOrdered: (ids: string[]) => void;
  refreshPrices: () => Promise<void>;
};

const Ctx = createContext<CartState | null>(null);

const keyFor = (userId: string) => `ns_cart_${userId}`;

// Remove old or deleted products, refresh price and stock
function sync(items: CartItem[], products: Product[]): CartItem[] {
  if (!products.length) return items;
  const byId = new Map(products.map((p) => [p.id, p]));
  return items
    .filter((i) => byId.has(i.id))
    .map((i) => {
      const fresh = byId.get(i.id)!;
      return {
        ...i,
        ...fresh,
        quantity: Math.min(i.quantity, Math.max(1, fresh.stock)),
        selected: i.selected,
      };
    });
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const userId = user?.id ?? null;

  const [items, setItems] = useState<CartItem[]>([]);
  const owner = useRef<string | null>(null);

  // When the user changes (login/logout), load that user's own cart
  useEffect(() => {
    let cancelled = false;
    owner.current = null;

    (async () => {
      if (!userId) {
        setItems([]);
        owner.current = null;
        return;
      }
      let saved: CartItem[] = [];
      try {
        const raw = await AsyncStorage.getItem(keyFor(userId));
        const parsed = raw ? JSON.parse(raw) : [];
        if (Array.isArray(parsed)) {
          saved = parsed.map((i: CartItem) => ({
            ...i,
            quantity: Math.max(1, Number(i.quantity) || 1),
            selected: i.selected !== false,
          }));
        }
      } catch {
        saved = [];
      }
      if (cancelled) return;
      owner.current = userId;
      setItems(saved);

      try {
        const { data } = await api<Product[]>('/products', { params: { limit: 500 } });
        if (!cancelled) setItems((cur) => sync(cur, data));
      } catch {
        /* offline: keep the old prices */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  // Save: only once this user's cart has been loaded
  useEffect(() => {
    if (userId && owner.current === userId) {
      AsyncStorage.setItem(keyFor(userId), JSON.stringify(items)).catch(() => {});
    }
  }, [items, userId]);

  const add = useCallback(
    (p: Product & { size?: string; color?: string }) => {
      if (!userId) {
        toast({
          title: 'Please login first',
          text: 'Login to add products to your cart.',
          to: '/login',
          label: 'Login',
        });
        return;
      }
      // Products with sizes or colours need a choice first (done on the product page)
      const needsSize = !!p.sizes?.length && !p.size;
      const needsColor = !!p.colors?.length && !p.color;
      if (needsSize || needsColor) {
        toast({
          title: 'Choose an option',
          text: `Please select a ${needsSize ? 'size' : 'colour'} for ${p.name}.`,
          to: `/product/${p.id}`,
          label: 'Choose',
        });
        return;
      }
      if (p.stock <= 0) {
        Alert.alert('Out of stock', 'Sorry! This product is out of stock.');
        return;
      }
      const existing = items.find((i) => i.id === p.id);
      if ((existing?.quantity ?? 0) >= p.stock) {
        Alert.alert('Stock limit', 'Sorry! Available stock limit reached.');
        return;
      }
      setItems((cur) =>
        existing
          ? cur.map((i) =>
              i.id === p.id
                ? { ...i, quantity: i.quantity + 1, size: p.size || i.size, color: p.color || i.color }
                : i,
            )
          : [...cur, { ...p, quantity: 1, selected: true }],
      );
      toast({ title: 'Added to cart', text: p.name, to: '/cart', label: 'View Cart' });
    },
    [items, userId, toast],
  );

  const setQuantity = useCallback(
    (id: string, qty: number) => {
      const item = items.find((i) => i.id === id);
      if (!item) return;
      if (qty > item.stock) {
        Alert.alert('Stock limit', 'Sorry! Available stock limit reached.');
        return;
      }
      setItems((cur) =>
        cur.map((i) => (i.id === id ? { ...i, quantity: qty } : i)).filter((i) => i.quantity > 0),
      );
    },
    [items],
  );

  const remove = useCallback((id: string) => setItems((cur) => cur.filter((i) => i.id !== id)), []);
  const toggle = useCallback(
    (id: string) =>
      setItems((cur) => cur.map((i) => (i.id === id ? { ...i, selected: !i.selected } : i))),
    [],
  );
  const toggleAll = useCallback(
    () =>
      setItems((cur) => {
        const all = cur.every((i) => i.selected);
        return cur.map((i) => ({ ...i, selected: !all }));
      }),
    [],
  );
  const removeOrdered = useCallback(
    (ids: string[]) => setItems((cur) => cur.filter((i) => !ids.includes(i.id))),
    [],
  );
  const refreshPrices = useCallback(async () => {
    try {
      const { data } = await api<Product[]>('/products', { params: { limit: 500 } });
      setItems((cur) => sync(cur, data));
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo<CartState>(
    () => ({
      items,
      selected: items.filter((i) => i.selected),
      count: items.reduce((s, i) => s + i.quantity, 0),
      add,
      setQuantity,
      remove,
      toggle,
      toggleAll,
      removeOrdered,
      refreshPrices,
    }),
    [items, add, setQuantity, remove, toggle, toggleAll, removeOrdered, refreshPrices],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useCart must be used inside CartProvider');
  return v;
}
