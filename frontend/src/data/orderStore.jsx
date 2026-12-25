import { apiData } from "../api/client";
import { invalidateProducts } from "./productStore";

/*
 Order (from the server):
 {
   id, status: "Pending"|"Shipped"|"Delivered"|"Cancelled",
   customer: { name, phone, city, address, email },
   items: [{ productId, name, image, category, price, quantity, size, color, lineTotal }],
   subtotal, discount, deliveryFee, total,
   coupon: { code, type, value } | null,
   paymentMethod, email, created_at, updated_at
 }
*/

/** cart: [{ id, quantity }]. The server looks up the price from the database. */
export async function placeOrder({ customer, cart, couponCode, paymentMethod, transactionId }) {
  const order = await apiData("/orders", {
    method: "POST",
    body: {
      customer,
      items: cart.map((item) => ({
        productId: String(item.id),
        quantity: item.quantity,
        size: item.size || undefined,
        color: item.color || undefined,
      })),
      couponCode: couponCode || undefined,
      paymentMethod: paymentMethod || undefined,
      transactionId: transactionId || undefined,
    },
  });
  invalidateProducts();
  window.dispatchEvent(new Event("ordersUpdated"));
  return order;
}

export async function fetchMyOrders() {
  return apiData("/orders/my");
}

export async function cancelOrder(orderId) {
  const order = await apiData(`/orders/${orderId}/cancel`, { method: "POST" });
  invalidateProducts();
  window.dispatchEvent(new Event("ordersUpdated"));
  return order;
}

// ---------- ADMIN ----------

export async function fetchAllOrders(status) {
  return apiData("/admin/orders", { params: { status } });
}

export async function updateOrderStatus(orderId, status) {
  const order = await apiData(`/admin/orders/${orderId}/status`, {
    method: "PUT",
    body: { status },
  });
  if (status === "Cancelled") invalidateProducts();
  window.dispatchEvent(new Event("ordersUpdated"));
  return order;
}

// Keep these in sync with FREE_DELIVERY_ABOVE and DELIVERY_FEE in the backend .env
export const FREE_DELIVERY_ABOVE = Number(import.meta.env.VITE_FREE_DELIVERY_ABOVE || 5000);
export const DELIVERY_FEE = Number(import.meta.env.VITE_DELIVERY_FEE || 250);

export function deliveryFeeFor(subtotal) {
  return subtotal >= FREE_DELIVERY_ABOVE ? 0 : DELIVERY_FEE;
}

export const ORDER_STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"];

// "2026-11-26T08:02:23+00:00" -> "26 Nov 2026"
export function formatOrderDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

// ---------- RETURNS AND COMPLAINTS ----------

export async function fetchOrderRequests(orderId) {
  return apiData(`/orders/${orderId}/requests`);
}

export async function createOrderRequest(orderId, { type, message }) {
  return apiData(`/orders/${orderId}/requests`, {
    method: "POST",
    body: { type, message },
  });
}

export async function fetchAllRequests(status) {
  return apiData("/admin/requests", { params: { status } });
}

export async function updateRequest(requestId, changes) {
  return apiData(`/admin/requests/${requestId}`, { method: "PUT", body: changes });
}
