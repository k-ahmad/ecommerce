
import { useState } from "react";
import { Link } from "react-router-dom";
import { ShoppingBag, Star, Heart, ImageOff } from "lucide-react";
import { discountPercent } from "../data/pricing";

export default function ProductCard({
  product,
  addToCart,
  isWishlisted = false,
  toggleWishlist,
}) {
  const [imageError, setImageError] = useState(false);
  const discount = discountPercent(product);

  return (
    <article className="product-card">
      <div className="product-image">
        <Link to={`/product/${product.id}`}>
          {!imageError && product.image ? (
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              onError={() => setImageError(true)}
            />
          ) : (
            <div className="product-image-placeholder">
              <ImageOff size={35} />
              <span>Image unavailable</span>
            </div>
          )}

          {discount > 0 ? (
            <span className="product-badge discount-badge">-{discount}%</span>
          ) : (
            ["NEW", "SALE", "PREMIUM"].includes(product.badge) && (
              <span className="product-badge">{product.badge}</span>
            )
          )}
        </Link>

        <button
          type="button"
          className="product-heart"
          onClick={() => toggleWishlist?.(product.id)}
          aria-label={
            isWishlisted
              ? "Remove from wishlist"
              : "Add to wishlist"
          }
          title={
            isWishlisted
              ? "Remove from wishlist"
              : "Add to wishlist"
          }
        >
          <Heart
            size={19}
            fill={isWishlisted ? "currentColor" : "none"}
            color={isWishlisted ? "#ef4444" : "currentColor"}
          />
        </button>
      </div>

      <div className="product-info">
        <span className="product-category">
          {product.category}
        </span>

        <h3>
          <Link to={`/product/${product.id}`} className="product-title-link">
            {product.name}
          </Link>
        </h3>

        <div className="rating">
          {Number(product.reviewCount) > 0 ? (
            <>
              <Star size={15} fill="currentColor" />
              <span>{product.rating}</span>
            </>
          ) : (
            <span>No reviews yet</span>
          )}
        </div>

        <div className="product-bottom">
          <div className="price">
            <strong>
              Rs. {Number(product.price).toLocaleString("en-PK")}
            </strong>
            {discount > 0 && (
              <del>Rs. {Number(product.oldPrice).toLocaleString("en-PK")}</del>
            )}
          </div>

          <button
            className="add-btn"
            onClick={() => addToCart(product)}
            aria-label={`Add ${product.name} to cart`}
          >
            <ShoppingBag size={18} />
          </button>
        </div>
      </div>
    </article>
  );
}
