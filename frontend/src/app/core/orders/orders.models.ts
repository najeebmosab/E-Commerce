// The order, checkout, payment and coupon shapes of docs/api/openapi.yaml. Every amount, status and
// permission in them comes from the server; the browser never works out a price or a state.
import { CartLine } from '../cart/cart.models';

export type OrderStatus =
  | 'PendingPayment'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'DeliveryFailed'
  | 'Cancelled';
export type PaymentStatus = 'Pending' | 'Paid' | 'Voided' | 'RefundRequired' | 'Refunded';
export type PaymentMethod = 'CashOnDelivery' | 'Electronic';

export interface Quote {
  lines: CartLine[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryFee: number;
  total: number;
  taxRate: number;
  taxAmount: number;
  taxIncluded: boolean;
  paymentRequired: boolean;
}

export interface PlaceOrderInput {
  addressId: number;
  paymentMethod: PaymentMethod;
  couponCode: string | null;
  expectedTotal: number;
}

export interface OrderLine {
  variantId: number;
  sku: string;
  productName: string;
  options: string | null;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderAddress {
  recipientName: string;
  phone: string;
  city: string;
  street: string;
  building: string;
  postalCode: string | null;
  notes: string | null;
}

export interface PaymentAttemptView {
  number: number;
  status: string;
  amount: number;
  createdAt: string;
  completedAt: string | null;
}

export interface TimelineEntry {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  at: string;
  reason: string | null;
}

export interface Order {
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  placedAt: string;
  paymentExpiresAt: string | null;
  lines: OrderLine[];
  subtotal: number;
  discount: number;
  couponCode: string | null;
  deliveryFee: number;
  total: number;
  taxRate: number;
  taxAmount: number;
  taxIncluded: boolean;
  address: OrderAddress;
  attempts: PaymentAttemptView[];
  timeline: TimelineEntry[];
  canCancel: boolean;
  canPay: boolean;
  hasInvoice: boolean;
}

export interface OrderSummary {
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  placedAt: string;
  total: number;
  itemCount: number;
  firstItemName: string;
  firstItemImageUrl: string | null;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface Invoice {
  invoiceNumber: string;
  issuedAt: string;
  cancelledAt: string | null;
  sellerName: string;
  sellerEmail: string;
  sellerPhone: string;
  sellerAddress: string;
  customerName: string;
  customerEmail: string;
  order: Order;
  isDemonstration: boolean;
}

export interface PaymentSession {
  sessionReference: string;
  amount: number;
  currency: string;
  expiresAt: string;
}

export const SCENARIOS = [
  'success',
  'failure',
  'delayed_success',
  'duplicate_notification',
  'duplicate_charge',
  'timeout',
] as const;
export type Scenario = (typeof SCENARIOS)[number];

export interface SimulateAccepted {
  scenario: Scenario;
  notificationDelaySeconds: number | null;
}

/** Tone of a status chip. */
export type Tone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger';

export const orderTone = (status: OrderStatus): Tone =>
  status === 'Delivered' || status === 'Confirmed'
    ? 'ok'
    : status === 'Cancelled' || status === 'DeliveryFailed'
      ? 'danger'
      : status === 'PendingPayment'
        ? 'warn'
        : 'brand';

export const paymentTone = (status: PaymentStatus): Tone =>
  status === 'Paid' ? 'ok' : status === 'RefundRequired' ? 'danger' : status === 'Pending' ? 'warn' : 'neutral';

// Administration

export interface AdminOrderSummary {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  placedAt: string;
  total: number;
  needsRefund: boolean;
}

export interface AdminPaymentAttempt {
  id: number;
  status: string;
  amount: number;
  currency: string;
  providerTransactionId: string | null;
  isApplied: boolean;
  needsRefund: boolean;
  refunded: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface AdminHistoryEntry {
  from: string | null;
  to: string;
  paymentStatus: string;
  actor: string;
  actorName: string | null;
  reason: string | null;
  at: string;
}

export interface AdminOrder {
  order: Order;
  customerId: string;
  customerName: string;
  customerEmail: string;
  attempts: AdminPaymentAttempt[];
  history: AdminHistoryEntry[];
  allowedStatuses: OrderStatus[];
  rowVersion: string;
}

export interface AdminOrderQuery {
  q: string;
  status: string;
  paymentStatus: string;
  needsRefund: boolean;
  /** Only the orders of one customer (a link from the customer's page). */
  customerId?: string;
  page: number;
  pageSize: number;
}

// Coupons

export type CouponType = 'Percent' | 'Fixed';
export type CouponState = 'active' | 'scheduled' | 'expired' | 'inactive' | 'exhausted';

export interface Coupon {
  id: number;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  usageLimit: number | null;
  redeemedCount: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  state: CouponState;
  rowVersion: string;
}

export interface CouponInput {
  code: string;
  type: CouponType;
  value: number;
  minSubtotal: number | null;
  usageLimit: number | null;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  rowVersion?: string;
}
