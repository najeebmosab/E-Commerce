import { AdminOrderSummary } from '../../../core/orders/orders.models';

export interface BestSeller {
  productId: number;
  name: string;
  unitsSold: number;
}

/** A variant at or below the low-stock threshold, as the inventory page lists it. */
export interface LowStockRow {
  variantId: number;
  productName: string;
  options: string | null;
  sku: string;
  quantity: number;
  isActive: boolean;
}

/** All-time totals (decision D1); the chart below them has its own period. */
export interface DashboardSummary {
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  totalOrders: number;
  totalCustomers: number;
  ordersNeedingRefund: number;
  recentOrders: AdminOrderSummary[];
  lowStock: LowStockRow[];
  bestSellers: BestSeller[];
}

/** One Asia/Jerusalem day, `date` as yyyy-MM-dd. */
export interface SalesDay {
  date: string;
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  orderCount: number;
}

export interface SalesSeries {
  days: SalesDay[];
  grossRevenue: number;
  refundedAmount: number;
  netRevenue: number;
  orderCount: number;
}

export type SalesPeriod = 7 | 30;
