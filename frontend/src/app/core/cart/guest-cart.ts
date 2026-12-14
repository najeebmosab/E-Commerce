// The guest cart in browser storage (DEC-043): variant and quantity only, never a price or anything personal.
// It is read afresh every time, so that several tabs work on the same cart.
import { CartItem, MAX_LINES, MAX_QUANTITY } from './cart.models';

export const GUEST_CART_KEY = 'cart';
/** A guest cart may be forgotten after this long without use (BR-CART-01). */
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Lines on their way into an account. They keep one key until the server has answered, so that sending
 * them again after a lost answer adds nothing.
 */
export interface PendingMerge {
  key: string;
  userId: string;
  items: CartItem[];
}

export interface StoredCart {
  items: CartItem[];
  pending: PendingMerge | null;
}

const empty = (): StoredCart => ({ items: [], pending: null });

/** Only well-formed lines, one per variant: the storage may have been edited by hand. */
function clean(items: unknown): CartItem[] {
  const lines = new Map<number, number>();
  for (const item of Array.isArray(items) ? (items as Partial<CartItem>[]) : []) {
    const { variantId, quantity } = item ?? {};
    if (
      Number.isSafeInteger(variantId) &&
      Number.isSafeInteger(quantity) &&
      variantId! > 0 &&
      variantId! <= 2_147_483_647 &&
      quantity! > 0
    ) {
      lines.set(variantId!, Math.min(MAX_QUANTITY, (lines.get(variantId!) ?? 0) + quantity!));
    }
  }
  return [...lines].slice(0, MAX_LINES).map(([variantId, quantity]) => ({ variantId, quantity }));
}

/** Where the browser refuses storage, the cart lasts as long as the page. */
let memory: string | null = null;

export function readGuestCart(now = Date.now()): StoredCart {
  let text = memory;
  try {
    text = localStorage.getItem(GUEST_CART_KEY) ?? memory;
  } catch {
    // Storage is blocked.
  }
  if (!text) {
    return empty();
  }
  try {
    const stored = JSON.parse(text) as Partial<StoredCart> & { updatedAt?: number };
    if (typeof stored.updatedAt !== 'number' || now - stored.updatedAt > KEEP_MS) {
      return empty();
    }
    const pending = stored.pending;
    return {
      items: clean(stored.items),
      pending:
        pending && typeof pending.key === 'string' && typeof pending.userId === 'string'
          ? { key: pending.key, userId: pending.userId, items: clean(pending.items) }
          : null,
    };
  } catch {
    return empty();
  }
}

export function writeGuestCart(cart: StoredCart, now = Date.now()): void {
  const nothing = !cart.items.length && !cart.pending;
  memory = nothing ? null : JSON.stringify({ ...cart, updatedAt: now });
  try {
    if (memory === null) {
      localStorage.removeItem(GUEST_CART_KEY);
    } else {
      localStorage.setItem(GUEST_CART_KEY, memory);
    }
  } catch {
    // Kept in memory for this visit.
  }
}
