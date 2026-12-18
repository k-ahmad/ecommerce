// New Home page sections: promo banners, hot deals, coupons, recently viewed.

import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Flame,
  Ticket,
  Truck,
  Sparkles,
} from "lucide-react";

import ProductCard from "./ProductCard";
import { couponLabel, discountPercent, formatRs } from "../data/pricing";

/* ---------------- PROMO BANNERS ---------------- */

export function PromoBanners({ products, coupons }) {
  const slides = useMemo(() => {
    const list = [
      {
        key: "delivery",
        icon: <Truck size={22} />,
        tag: "FREE DELIVERY",
        title: "Free delivery on orders above Rs. 5,000",
        text: "Shop more, pay less. Cash on Delivery is available on every order.",
        cta: "Shop now",
        href: "#products",
        tone: "lime",
      },
    ];

    const topCoupon = coupons[0];
    if (topCoupon) {
      list.push({
        key: "coupon",
        icon: <Ticket size={22} />,
        tag: "COUPON OFFER",
        title:
          topCoupon.type === "percentage"
            ? `Get ${topCoupon.value}% off with code ${topCoupon.code}`
            : `Get ${formatRs(topCoupon.value)} off with code ${topCoupon.code}`,
        text: topCoupon.minOrder
          ? `Valid on orders above ${formatRs(topCoupon.minOrder)}. Enter the code at checkout.`
          : "Enter the code at checkout.",
        cta: "See all coupons",
        href: "#coupons",
        tone: "violet",
      });
    }

    const onSale = products.filter((p) => discountPercent(p) > 0);
    if (onSale.length > 0) {
      const best = Math.max(...onSale.map(discountPercent));
      list.push({
        key: "sale",
        icon: <Flame size={22} />,
        tag: "HOT DEALS",
        title: `Up to ${best}% off on ${onSale.length} product${onSale.length > 1 ? "s" : ""}`,
        text: "Limited stock. Grab your favourites before they are gone.",
        cta: "View deals",
        href: "#deals",
        tone: "orange",
      });
    }

    return list;
  }, [products, coupons]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const current = Math.min(index, slides.length - 1);

  useEffect(() => {
    if (paused || slides.length < 2) return undefined;
    const timer = setInterval(() => setIndex((i) => (i + 1) % slides.length), 5000);
    return () => clearInterval(timer);
  }, [paused, slides.length]);

  const go = (step) => setIndex((current + step + slides.length) % slides.length);
  const slide = slides[current];

  return (
    <section className="promo-section">
      <div className="container">
        <div
          className={`promo-banner promo-${slide.tone}`}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <motion.div
            key={slide.key}
            className="promo-content"
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            <span className="promo-tag">
              {slide.icon} {slide.tag}
            </span>
            <h2>{slide.title}</h2>
            <p>{slide.text}</p>
            <a href={slide.href} className="primary-btn">
              {slide.cta} <ArrowRight size={18} />
            </a>
          </motion.div>

          {slides.length > 1 && (
            <>
              <button
                type="button"
                className="promo-arrow promo-prev"
                onClick={() => go(-1)}
                aria-label="Previous banner"
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="promo-arrow promo-next"
                onClick={() => go(1)}
                aria-label="Next banner"
              >
                <ChevronRight size={20} />
              </button>

              <div className="promo-dots">
                {slides.map((s, i) => (
                  <button
                    type="button"
                    key={s.key}
                    className={i === current ? "active" : ""}
                    onClick={() => setIndex(i)}
                    aria-label={`Show banner ${i + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- HOT DEALS ---------------- */

export function DealsSection({ products, addToCart, wishlist, onWishlist }) {
  const deals = products
    .filter((p) => discountPercent(p) > 0 && Number(p.stock) > 0)
    .sort((a, b) => discountPercent(b) - discountPercent(a))
    .slice(0, 4);

  if (deals.length === 0) return null;

  return (
    <section className="section deals-section" id="deals">
      <div className="container">
        <div className="section-top">
          <div>
            <span className="eyebrow">
              <Flame size={15} /> LIMITED TIME
            </span>
            <h2 className="section-heading">Hot Deals</h2>
            <p className="section-subtitle">
              The biggest discounts in our store right now.
            </p>
          </div>
        </div>

        <div className="product-grid">
          {deals.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              addToCart={addToCart}
              isWishlisted={wishlist.includes(String(product.id))}
              toggleWishlist={onWishlist}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- COUPONS ---------------- */

function CouponCard({ coupon }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(coupon.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked: the code is visible, the customer can type it.
    }
  }

  return (
    <div className="coupon-card">
      <div className="coupon-left">
        <strong>{couponLabel(coupon)}</strong>
        <small>
          {coupon.minOrder ? `On orders above ${formatRs(coupon.minOrder)}` : "On any order"}
        </small>
        {coupon.expiry && <small>Valid until {coupon.expiry}</small>}
      </div>

      <div className="coupon-right">
        <span className="coupon-code">{coupon.code}</span>
        <button type="button" className="coupon-copy" onClick={copy}>
          {copied ? <Check size={15} /> : <Copy size={15} />}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
    </div>
  );
}

export function CouponsSection({ coupons }) {
  if (coupons.length === 0) return null;

  return (
    <section className="section coupons-section" id="coupons">
      <div className="container">
        <div className="section-top">
          <div>
            <span className="eyebrow">
              <Ticket size={15} /> SAVE MORE
            </span>
            <h2 className="section-heading">Offers &amp; Coupons</h2>
            <p className="section-subtitle">
              Copy a code and enter it in your cart or at checkout.
            </p>
          </div>
        </div>

        <div className="coupon-grid">
          {coupons.map((coupon) => (
            <CouponCard key={coupon.code} coupon={coupon} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- RECENTLY VIEWED ---------------- */

export function RecentlyViewed({ products, ids, addToCart, wishlist, onWishlist }) {
  const items = ids
    .map((id) => products.find((p) => String(p.id) === String(id)))
    .filter(Boolean)
    .slice(0, 4);

  if (items.length === 0) return null;

  return (
    <section className="section recent-section">
      <div className="container">
        <div className="section-top">
          <div>
            <span className="eyebrow">
              <Sparkles size={15} /> PICK UP WHERE YOU LEFT OFF
            </span>
            <h2 className="section-heading">Recently Viewed</h2>
          </div>

          <Link to="/wishlist" className="text-link">
            Your wishlist <ArrowRight size={17} />
          </Link>
        </div>

        <div className="product-grid">
          {items.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              addToCart={addToCart}
              isWishlisted={wishlist.includes(String(product.id))}
              toggleWishlist={onWishlist}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
