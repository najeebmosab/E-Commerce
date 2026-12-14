export type StockFilter = 'all' | 'low' | 'out';

/** One variant. `options` is missing when the product has nothing to choose. */
export interface InventoryRow {
  variantId: number;
  productName: string;
  options?: string | null;
  sku: string;
  quantity: number;
  isLowStock: boolean;
  isActive: boolean;
  imageUrl?: string | null;
}

export interface InventoryPage {
  items: InventoryRow[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  lowStockThreshold: number;
  counts: Record<StockFilter, number>;
}

export interface Adjustment {
  /** Added to the stock, never the new total. */
  quantityChange: number;
  note: string;
  /** The same value again changes nothing and returns the first movement. */
  clientRequestId: string;
}

export interface Movement {
  id: number;
  type: 'Initial' | 'Adjustment' | 'OrderPlaced' | 'OrderCancelled';
  quantityChange: number;
  quantityAfter: number;
  orderNumber?: string | null;
  actorName?: string | null;
  note?: string | null;
  createdAt: string;
}

export interface MovementPage {
  items: Movement[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}
