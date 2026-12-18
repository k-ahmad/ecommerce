import type { Coupon, Product } from '@/lib/types';
import { money } from '@/lib/api';

/** Discount in percent when oldPrice is higher than price, otherwise 0. */
export function discountPercent(p: Pick<Product, 'price' | 'oldPrice'>): number {
  const price = Number(p.price);
  const old = Number(p.oldPrice);
  if (!old || !price || old <= price) return 0;
  return Math.round(((old - price) / old) * 100);
}

/** "10% OFF" or "Rs. 500 OFF". */
export function couponLabel(c: Coupon): string {
  return c.type === 'percentage' ? `${c.value}% OFF` : `${money(c.value)} OFF`;
}
