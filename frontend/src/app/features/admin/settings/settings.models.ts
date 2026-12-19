/** The store settings as the API holds them (BR-SET-01). There is no secret among them (BR-SET-03). */
export interface StoreSettings {
  storeName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  lowStockThreshold: number;
  deliveryFee: number;
  /** Null means there is no free delivery. */
  freeDeliveryThreshold: number | null;
  taxRate: number;
  notifyOrderConfirmed: boolean;
  notifyOrderShipped: boolean;
  notifyOrderDelivered: boolean;
  notifyOrderCancelled: boolean;
  rowVersion: string;
}

export interface ActivityEntry {
  id: number;
  /** Null when the application acted by itself. */
  actorName: string | null;
  actorType: 'Admin' | 'System';
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown> | null;
  createdAt: string;
}
