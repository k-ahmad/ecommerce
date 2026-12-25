import ForgotPassword from "./pages/ForgotPassword";
import { useState, useEffect, useRef } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Link,
} from "react-router-dom";

import Navbar from "./components/Navbar";
import Notifications from "./pages/Notifications";
import { loadStore } from "./data/storeInfo";
import Footer from "./components/Footer";

import Home from "./pages/Home";
import Products from "./pages/Products";
import ProductDetails from "./pages/ProductDetails";
import Cart from "./pages/Cart";
import Checkout from "./pages/Checkout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Account from "./pages/Account";
import Orders from "./pages/Orders";
import Contact from "./pages/Contact";
import About from "./pages/About";
import Admin from "./pages/Admin";
import Wishlist from "./pages/Wishlist";

import { getCurrentUser, isLoggedIn } from "./api/client";
import { refreshMe } from "./data/authStore";
import { fetchProducts } from "./data/productStore";
import { loadWishlist } from "./data/wishlistStore";

import "./App.css";
import "./styles/Pages.css";

// ADMIN SECURITY
function AdminRoute({ children }) {
  const currentUser = isLoggedIn() ? getCurrentUser() : null;

  if (!currentUser) {
    return <Navigate to="/login" replace />;
  }

  if (currentUser.role !== "admin") {
    return <Navigate to="/" replace />;
  }

  return children;
}

// EACH USER HAS A SEPARATE CART: after login only that user's cart is shown
function currentUserId() {
  if (!isLoggedIn()) return null;
  const user = getCurrentUser();
  return user?.id || user?._id || user?.email || null;
}

function cartKey(userId) {
  return `cart_${userId}`;
}

function loadCart(userId) {
  if (!userId) return [];

  try {
    const savedCart = JSON.parse(localStorage.getItem(cartKey(userId)) || "[]");

    if (!Array.isArray(savedCart)) return [];

    return savedCart.map((item) => ({
      ...item,
      quantity: Math.max(1, Number(item.quantity) || 1),
      selected: item.selected !== false,
    }));
  } catch (error) {
    console.error("Cart loading error:", error);
    return [];
  }
}

// Remove old (or deleted) products, refresh price/stock
function syncCart(items, products) {
  if (!products.length) return items;

  const byId = new Map(products.map((p) => [String(p.id), p]));

  return items
    .filter((item) => byId.has(String(item.id)))
    .map((item) => {
      const fresh = byId.get(String(item.id));
      return {
        ...item,
        ...fresh,
        quantity: Math.min(item.quantity, Math.max(1, fresh.stock)),
        selected: item.selected,
      };
    });
}

function Store() {
  const [userId, setUserId] = useState(currentUserId);
  const [cart, setCart] = useState(() => loadCart(currentUserId()));
  const productsRef = useRef([]);
  const cartOwner = useRef(userId);

  // Delivery fee and contact details set by the admin
  useEffect(() => {
    loadStore();
  }, []);

  // Switch the user on login / logout
  useEffect(() => {
    function onAuthChanged() {
      setUserId(currentUserId());
    }

    window.addEventListener("authChanged", onAuthChanged);
    return () => window.removeEventListener("authChanged", onAuthChanged);
  }, []);

  // SAVE CART (only for a logged-in user, under their own key)
  // Note: this effect is placed BEFORE the load effect below, so that
  // the old cart is not saved under the new user's key when users switch.
  useEffect(() => {
    if (userId && cartOwner.current === userId) {
      localStorage.setItem(cartKey(userId), JSON.stringify(cart));
    }
  }, [cart, userId]);

  // When the user changes, load that user's cart (empty on logout)
  useEffect(() => {
    if (cartOwner.current === userId) return;

    cartOwner.current = userId;
    setCart(syncCart(loadCart(userId), productsRef.current));
  }, [userId]);

  // ON APP START: check login, sync wishlist and cart with the database
  useEffect(() => {
    // Remove the old shared cart (from before per-user carts)
    try {
      localStorage.removeItem("cart");
    } catch {
      /* ignore */
    }

    if (isLoggedIn()) {
      refreshMe()
        .then(() => loadWishlist())
        .catch(() => {});
    }

    fetchProducts()
      .then((products) => {
        productsRef.current = products;
        setCart((currentCart) => syncCart(currentCart, products));
      })
      .catch(() => {});
  }, []);

  // "ADDED TO CART" MESSAGE
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  function showToast(message) {
    clearTimeout(toastTimer.current);
    setToast({ ...message, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }

  useEffect(() => () => clearTimeout(toastTimer.current), []);

  // ADD PRODUCT TO CART
  function addToCart(product) {
    // No cart without login: ask the user to login first
    if (!currentUserId()) {
      showToast({
        title: "Please login first",
        text: "Login to add products to your cart.",
        to: "/login",
        label: "Login",
      });
      return;
    }

    // Products with sizes or colours need a choice first (done on the product page)
    const needsSize = product.sizes?.length > 0 && !product.size;
    const needsColor = product.colors?.length > 0 && !product.color;
    if (needsSize || needsColor) {
      showToast({
        title: "Choose an option",
        text: `Please select a ${needsSize ? "size" : "colour"} for ${product.name}.`,
        to: `/product/${product.id}`,
        label: "Choose",
      });
      return;
    }

    const existing = cart.find(
      (item) => String(item.id) === String(product.id),
    );

    const stockAvailable =
      product.stock !== undefined &&
      product.stock !== null &&
      product.stock !== "";

    const stock = stockAvailable ? Number(product.stock) : Infinity;

    if (stock <= 0) {
      alert("Sorry! This product is out of stock.");
      return;
    }

    const currentQuantity = existing ? existing.quantity : 0;

    if (currentQuantity >= stock) {
      alert("Sorry! Available stock limit reached.");
      return;
    }

    if (existing) {
      setCart((currentCart) =>
        currentCart.map((item) =>
          String(item.id) === String(product.id)
            ? {
                ...item,
                quantity: item.quantity + 1,
                size: product.size || item.size,
                color: product.color || item.color,
              }
            : item,
        ),
      );
    } else {
      setCart((currentCart) => [
        ...currentCart,
        {
          ...product,
          quantity: 1,
          selected: true,
        },
      ]);
    }

    showToast({
      title: "Added to cart",
      text: product.name,
      to: "/cart",
      label: "View Cart",
    });
  }

  // UPDATE PRODUCT QUANTITY
  function updateQuantity(id, amount) {
    const item = cart.find((product) => String(product.id) === String(id));

    if (!item) return;

    const stockAvailable =
      item.stock !== undefined && item.stock !== null && item.stock !== "";

    const stock = stockAvailable ? Number(item.stock) : Infinity;

    const newQuantity = item.quantity + amount;

    if (newQuantity > stock) {
      alert("Sorry! Available stock limit reached.");
      return;
    }

    setCart((currentCart) =>
      currentCart
        .map((product) =>
          String(product.id) === String(id)
            ? {
                ...product,
                quantity: product.quantity + amount,
              }
            : product,
        )
        .filter((product) => product.quantity > 0),
    );
  }

  // REMOVE SINGLE PRODUCT
  function removeFromCart(id) {
    setCart((currentCart) =>
      currentCart.filter((item) => String(item.id) !== String(id)),
    );
  }

  // SELECT OR UNSELECT PRODUCT
  function toggleSelection(id) {
    setCart((currentCart) =>
      currentCart.map((item) =>
        String(item.id) === String(id)
          ? {
              ...item,
              selected: item.selected === false,
            }
          : item,
      ),
    );
  }

  // SELECTED PRODUCTS ONLY
  function getSelectedCart(currentCart) {
    return currentCart.filter((item) => item.selected !== false);
  }

  const selectedCart = getSelectedCart(cart);

  // CLEAR ONLY ORDERED PRODUCTS
  function clearCart(orderedIds = []) {
    const ids = orderedIds.map(String);

    setCart((currentCart) =>
      currentCart.filter((item) => !ids.includes(String(item.id))),
    );
  }

  // NAVBAR CART COUNT
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      <Navbar cartCount={cartCount} />

      <Routes>
        <Route path="/" element={<Home addToCart={addToCart} />} />

        <Route path="/products" element={<Products addToCart={addToCart} />} />

        {/* PRODUCT DETAILS - BOTH URLS SUPPORTED */}
        <Route
          path="/product/:id"
          element={<ProductDetails addToCart={addToCart} />}
        />

        <Route
          path="/products/:id"
          element={<ProductDetails addToCart={addToCart} />}
        />

        <Route
          path="/cart"
          element={
            <Cart
              cart={cart}
              updateQuantity={updateQuantity}
              removeFromCart={removeFromCart}
              toggleSelection={toggleSelection}
            />
          }
        />

        <Route
          path="/checkout"
          element={
            <Checkout
              cart={selectedCart}
              clearCart={clearCart}
              removeFromCart={removeFromCart}
            />
          }
        />

        <Route path="/login" element={<Login />} />

        <Route path="/register" element={<Register />} />

        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route path="/account" element={<Account />} />

        <Route path="/orders" element={<Orders />} />

        <Route path="/notifications" element={<Notifications />} />

        <Route path="/contact" element={<Contact />} />

        <Route path="/about" element={<About />} />

        {/* WISHLIST */}
        <Route path="/wishlist" element={<Wishlist addToCart={addToCart} />} />

        {/* ADMIN */}
        <Route
          path="/admin"
          element={
            <AdminRoute>
              <Admin />
            </AdminRoute>
          }
        />

        {/* 404 PAGE */}
        <Route
          path="*"
          element={
            <main className="container section">
              <h1 className="section-heading">404 - Page Not Found</h1>

              <a href="/" className="primary-btn">
                Go Home
              </a>
            </main>
          }
        />
      </Routes>

      <Footer />

      {toast && (
        <div className="cart-toast" role="status" key={toast.key}>
          <span className="cart-toast-text">
            <strong>{toast.title}</strong>
            <small>{toast.text}</small>
          </span>
          <Link to={toast.to} className="cart-toast-link" onClick={() => setToast(null)}>
            {toast.label}
          </Link>
        </div>
      )}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Store />
    </BrowserRouter>
  );
}
