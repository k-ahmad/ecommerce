// Small price helpers shared by the Home page and product cards.

/** Discount in percent when oldPrice is higher than price, otherwise 0. */
export function discountPercent(product) {
  const price = Number(product?.price);
  const oldPrice = Number(product?.oldPrice);
  if (!oldPrice || !price || oldPrice <= price) return 0;
  return Math.round(((oldPrice - price) / oldPrice) * 100);
}

export function formatRs(value) {
  return `Rs. ${Number(value || 0).toLocaleString("en-PK")}`;
}

/** Human readable text for a coupon: "10% OFF" or "Rs. 500 OFF". */
export function couponLabel(coupon) {
  return coupon.type === "percentage"
    ? `${coupon.value}% OFF`
    : `${formatRs(coupon.value)} OFF`;
}
