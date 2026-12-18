// Recently viewed products, remembered on this device only.

const KEY = "recentlyViewed";
const MAX = 8;

export function getRecentlyViewedIds() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list.map(String) : [];
  } catch {
    return [];
  }
}

export function addRecentlyViewed(id) {
  if (!id) return;
  try {
    const next = [String(id), ...getRecentlyViewedIds().filter((x) => x !== String(id))];
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
  } catch {
    // storage not available: simply skip
  }
}
