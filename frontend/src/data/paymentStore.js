import { apiData } from "../api/client";

export const COD = "Cash on Delivery";

// Methods customers can choose (only those the admin has filled in)
export function fetchPaymentMethods() {
  return apiData("/settings/payment");
}

export function fetchPaymentSettings() {
  return apiData("/admin/settings/payment");
}

export function savePaymentSettings(methods) {
  return apiData("/admin/settings/payment", { method: "PUT", body: { methods } });
}

export function updatePaymentStatus(orderId, paymentStatus) {
  return apiData(`/admin/orders/${orderId}/payment`, {
    method: "PUT",
    body: { paymentStatus },
  });
}
