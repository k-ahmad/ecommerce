import { useSyncExternalStore } from 'react';
import { api } from '@/lib/api';

export type StoreSettings = {
  deliveryFee: number;
  freeDeliveryAbove: number;
  whatsapp: string;
  phone: string;
  email: string;
};

// Starting values. The real ones are set by the admin and loaded from the server.
let store: StoreSettings = {
  deliveryFee: 250,
  freeDeliveryAbove: 5000,
  whatsapp: '923322083983',
  phone: '+923322083983',
  email: 'kashiinformation@gmail.com',
};

const listeners = new Set<() => void>();

export const getStore = () => store;

export function setStore(values: Partial<StoreSettings>) {
  store = { ...store, ...values };
  listeners.forEach((l) => l());
}

export function useStoreSettings(): StoreSettings {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getStore,
    getStore,
  );
}

export async function loadStoreSettings() {
  try {
    setStore((await api<StoreSettings>('/settings/store')).data);
  } catch {
    // keep the starting values when the server is not reachable
  }
}
