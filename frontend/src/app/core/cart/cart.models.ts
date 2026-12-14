// The cart shapes of docs/api/openapi.yaml. Prices and stock in them always come from the server.
import { ProductImage } from '../catalog/catalog.models';

export type CartIssue = 'none' | 'price_changed' | 'quantity_capped' | 'unavailable';

export interface CartLine {
  variantId: number;
  /** Empty for a product that was never on sale. */
  productSlug: string;
  productName: string;
  options: string | null;
  image: ProductImage | null;
  unitPrice: number;
  previousUnitPrice: number | null;
  quantity: number;
  availableQuantity: number;
  lineTotal: number;
  issue: CartIssue;
}

export interface Cart {
  lines: CartLine[];
  subtotal: number;
  deliveryFee: number;
  freeDeliveryRemaining: number | null;
  total: number;
  canCheckout: boolean;
}

/** All that a browser ever keeps of a cart: what and how many. */
export interface CartItem {
  variantId: number;
  quantity: number;
}

export interface MergeAdjustment {
  variantId: number;
  productName: string;
  reason: 'capped' | 'removed';
  quantity: number;
}

export interface CartMergeResult {
  cart: Cart;
  adjustments: MergeAdjustment[];
}

export const MAX_LINES = 50;
export const MAX_QUANTITY = 999;

export const itemCount = (items: readonly { quantity: number }[]): number =>
  items.reduce((sum, item) => sum + item.quantity, 0);
