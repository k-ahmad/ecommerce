import { useSyncExternalStore } from "react";
import { apiData } from "../api/client";

// Store settings (delivery fee, contact details). The admin can change them,
// so they are loaded from the server; these are only the starting values.
let store = {
  deliveryFee: 250,
  freeDeliveryAbove: 5000,
  whatsapp: "923322083983",
  phone: "+923322083983",
  email: "kashiinformation@gmail.com",
};

const listeners = new Set();

export function getStore() {
  return store;
}

export function setStore(values) {
  store = { ...store, ...values };
  listeners.forEach((listener) => listener());
}

export function useStore() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getStore
  );
}

export async function loadStore() {
  try {
    setStore(await apiData("/settings/store"));
  } catch {
    // keep the starting values when the server is not reachable
  }
}
