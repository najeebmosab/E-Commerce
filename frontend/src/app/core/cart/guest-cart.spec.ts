import { GUEST_CART_KEY, readGuestCart, writeGuestCart } from './guest-cart';

const DAY = 24 * 60 * 60 * 1000;

describe('guest cart storage', () => {
  beforeEach(() => writeGuestCart({ items: [], pending: null }));

  it('keeps only variants and quantities, and forgets an empty cart', () => {
    writeGuestCart({ items: [{ variantId: 4, quantity: 2 }], pending: null });

    expect(readGuestCart().items).toEqual([{ variantId: 4, quantity: 2 }]);
    writeGuestCart({ items: [], pending: null });
    expect(localStorage.getItem(GUEST_CART_KEY)).toBeNull();
  });

  it('reads only well-formed lines from storage edited by hand', () => {
    localStorage.setItem(
      GUEST_CART_KEY,
      JSON.stringify({
        updatedAt: Date.now(),
        items: [
          { variantId: 1, quantity: 2, unitPrice: 0.01 },
          { variantId: 1, quantity: 3 },
          { variantId: 2, quantity: 0 },
          { variantId: -3, quantity: 1 },
          { variantId: 4.5, quantity: 1 },
          { variantId: 5, quantity: 5000 },
          null,
        ],
      }),
    );

    expect(readGuestCart().items).toEqual([
      { variantId: 1, quantity: 5 },
      { variantId: 5, quantity: 999 },
    ]);
  });

  it('forgets a cart after thirty days without use', () => {
    const now = Date.now();
    writeGuestCart({ items: [{ variantId: 1, quantity: 1 }], pending: null }, now);

    expect(readGuestCart(now + 29 * DAY).items).toHaveLength(1);
    expect(readGuestCart(now + 31 * DAY).items).toHaveLength(0);
  });

  it('treats unreadable storage as empty', () => {
    localStorage.setItem(GUEST_CART_KEY, '{not json');

    expect(readGuestCart()).toEqual({ items: [], pending: null });
  });
});
