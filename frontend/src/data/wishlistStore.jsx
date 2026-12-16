import { apiData, isLoggedIn, ApiError } from "../api/client";

// The wishlist is saved on the server in the user's account (login required).
// ids are always strings.
let ids = [];

export function getWishlist() {
  return isLoggedIn() ? ids : [];
}

export async function loadWishlist() {
  if (!isLoggedIn()) {
    ids = [];
  } else {
    const products = await apiData("/wishlist");
    ids = products.map((p) => String(p.id));
  }
  window.dispatchEvent(new Event("wishlistUpdated"));
  return ids;
}

// Full wishlist products (for the Wishlist page)
export async function fetchWishlistProducts() {
  if (!isLoggedIn()) return [];
  const products = await apiData("/wishlist");
  ids = products.map((p) => String(p.id));
  return products;
}

/** Add/remove. Throws ApiError(status 401) if not logged in. */
export async function toggleWishlist(productId) {
  if (!isLoggedIn()) {
    throw new ApiError("Please login to use your wishlist.", 401);
  }

  const id = String(productId);
  const { inWishlist } = await apiData(`/wishlist/${id}`, { method: "POST" });

  ids = inWishlist ? [...new Set([...ids, id])] : ids.filter((x) => x !== id);
  window.dispatchEvent(new Event("wishlistUpdated"));
  return ids;
}

// Reload the wishlist on login/logout
window.addEventListener("authChanged", () => {
  loadWishlist().catch(() => {});
});
