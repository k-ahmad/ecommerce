export type Product = {
  id: string;
  name: string;
  price: number;
  oldPrice?: number | null;
  stock: number;
  category: string;
  image?: string;
  images?: string[];
  sizes?: string[];
  colors?: string[];
  description?: string;
  badge?: string;
  rating?: number;
  reviewCount?: number;
};

export type Category = {
  id: string;
  name: string;
  icon?: string;
  productCount?: number;
};

export type CartItem = Product & { quantity: number; selected: boolean; size?: string; color?: string };

export type PaymentMethod = {
  key: string;
  label: string;
  accountTitle: string;
  accountNumber: string;
  instructions: string;
  enabled: boolean;
};

export type OrderRequest = {
  id: string;
  order_id: string;
  userName?: string;
  email?: string;
  type: 'Return' | 'Complaint';
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved' | 'Rejected';
  reply?: string;
  created_at: string;
};

export type OrderItem = {
  productId: string;
  name: string;
  image?: string;
  category?: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
  lineTotal: number;
};

export type Order = {
  id: string;
  customer: { name: string; phone: string; city: string; address: string; email?: string };
  items: OrderItem[];
  subtotal: number;
  discount: number;
  deliveryFee: number;
  coupon?: { code: string } | null;
  total: number;
  paymentMethod: string;
  paymentStatus?: 'Unpaid' | 'Awaiting Verification' | 'Paid' | 'Rejected';
  transactionId?: string;
  status: 'Pending' | 'Shipped' | 'Delivered' | 'Cancelled';
  history?: { status: string; at: string }[];
  created_at: string;
};

export type Review = {
  id: string;
  userName: string;
  rating: number;
  comment: string;
  created_at: string;
};

export type Coupon = {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minOrder: number;
  expiry?: string | null;
};
