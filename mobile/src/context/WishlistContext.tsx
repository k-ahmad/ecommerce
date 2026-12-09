import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { api } from '@/lib/api';
import type { Product } from '@/lib/types';

type State = {
  ids: string[];
  products: Product[];
  has: (id: string) => boolean;
  toggle: (id: string) => Promise<void>;
  reload: () => Promise<void>;
};

const Ctx = createContext<State | null>(null);

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const [products, setProducts] = useState<Product[]>([]);

  const reload = useCallback(async () => {
    if (!user) {
      setProducts([]);
      return;
    }
    try {
      const { data } = await api<Product[]>('/wishlist');
      setProducts(data || []);
    } catch {
      /* ignore */
    }
  }, [user]);

  useEffect(() => {
    reload();
  }, [reload]);

  const toggle = useCallback(
    async (id: string) => {
      if (!user) {
        toast({ title: 'Please login first', text: 'Login to use your wishlist.', to: '/login', label: 'Login' });
        return;
      }
      try {
        await api(`/wishlist/${id}`, { method: 'POST' });
        await reload();
      } catch {
        /* ignore */
      }
    },
    [user, toast, reload],
  );

  const ids = products.map((p) => p.id);

  return (
    <Ctx.Provider value={{ ids, products, has: (id) => ids.includes(id), toggle, reload }}>
      {children}
    </Ctx.Provider>
  );
}

export function useWishlist() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useWishlist must be used inside WishlistProvider');
  return v;
}
