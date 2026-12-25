import { apiData } from "../api/client";

export function fetchNotifications() {
  return apiData("/notifications");
}

export function markAllRead() {
  return apiData("/notifications/read", { method: "POST", body: {} });
}

export function saveStoreSettings(values) {
  return apiData("/admin/settings/store", { method: "PUT", body: values });
}
