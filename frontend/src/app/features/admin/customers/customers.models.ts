import { AdminOrderSummary } from '../../../core/orders/orders.models';

/** What an administrator may see of a customer. There is no credential of any kind in it. */
export interface AdminCustomerSummary {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  language: string;
  joinedAt: string;
  /** Every order of the customer, whatever its status. */
  orderCount: number;
  isActive: boolean;
  deactivatedAt: string | null;
}

export interface AdminCustomer {
  customer: AdminCustomerSummary;
  recentOrders: AdminOrderSummary[];
}

export type CustomerStatus = '' | 'active' | 'inactive';
