import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { authResult, testProviders } from '../../../testing/providers';
import { AuthService } from '../auth/auth.service';
import { Role } from '../auth/auth.models';
import { ToastService } from '../notifications/toast.service';
import { Cart } from './cart.models';
import { CartService } from './cart.service';
import { readGuestCart, writeGuestCart } from './guest-cart';

const cart = (quantity = 0): Cart => ({
  lines: quantity
    ? [
        {
          variantId: 7,
          productSlug: 'lamp',
          productName: 'Lamp',
          options: null,
          image: null,
          unitPrice: 10,
          previousUnitPrice: null,
          quantity,
          availableQuantity: 9,
          lineTotal: 10 * quantity,
          issue: 'none',
        },
      ]
    : [],
  subtotal: 10 * quantity,
  deliveryFee: 0,
  freeDeliveryRemaining: null,
  total: 10 * quantity,
  canCheckout: quantity > 0,
});

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe('CartService', () => {
  let service: CartService;
  let http: HttpTestingController;

  beforeEach(() => {
    writeGuestCart({ items: [], pending: null });
    TestBed.configureTestingModule({ providers: testProviders });
    service = TestBed.inject(CartService);
    http = TestBed.inject(HttpTestingController);
  });

  async function signIn(role: Role = 'Customer'): Promise<void> {
    TestBed.inject(AuthService).login('maya@example.com', 'password').subscribe();
    http.expectOne('/api/v1/auth/login').flush(authResult(role));
    TestBed.tick();
    await settle();
  }

  const merges = () => http.match('/api/v1/cart/merge');

  it('keeps a guest cart in the browser, within the stock', async () => {
    expect(await firstValueFrom(service.add(7, 2, 3))).toBe('added');
    expect(await firstValueFrom(service.add(7, 2, 3))).toBe('limit');
    expect(await firstValueFrom(service.add(7, 1, 3))).toBe('added');

    expect(readGuestCart().items).toEqual([{ variantId: 7, quantity: 3 }]);
    expect(service.count()).toBe(3);
    http.expectNone(() => true);
  });

  it('forgets a variant the server no longer knows', async () => {
    writeGuestCart({
      items: [
        { variantId: 7, quantity: 1 },
        { variantId: 99, quantity: 1 },
      ],
      pending: null,
    });
    const view = firstValueFrom(service.view());
    http.expectOne('/api/v1/cart/preview').flush(cart(1));
    await view;

    expect(readGuestCart().items).toEqual([{ variantId: 7, quantity: 1 }]);
  });

  it('merges the guest cart after sign-in and then forgets it', async () => {
    await firstValueFrom(service.add(7, 2, 9));

    await signIn();
    const [merge] = merges();
    expect(merge.request.body.items).toEqual([{ variantId: 7, quantity: 2 }]);
    merge.flush({ cart: cart(2), adjustments: [] });
    await settle();
    http.expectOne('/api/v1/cart').flush(cart(2));

    expect(readGuestCart()).toEqual({ items: [], pending: null });
    expect(service.count()).toBe(2);
    expect(merges()).toHaveLength(0);
  });

  it('sends a merge that got no answer again with the same key, then what was added since', async () => {
    await firstValueFrom(service.add(7, 2, 9));
    await signIn();
    const first = merges()[0];
    const key = first.request.body.mergeKey as string;
    first.error(new ProgressEvent('error'), { status: 0 });
    await settle();
    expect(readGuestCart().pending).toMatchObject({ key, userId: 'u1' });

    // Something else was put in the browser's cart in the meantime.
    writeGuestCart({ ...readGuestCart(), items: [{ variantId: 8, quantity: 1 }] });
    const view = firstValueFrom(service.view());
    await settle();
    const again = merges()[0];
    expect(again.request.body).toEqual({ mergeKey: key, items: [{ variantId: 7, quantity: 2 }] });
    again.flush({ cart: cart(2), adjustments: [] });
    await settle();
    const later = merges()[0];
    expect(later.request.body.mergeKey).not.toBe(key);
    expect(later.request.body.items).toEqual([{ variantId: 8, quantity: 1 }]);
    later.flush({ cart: cart(3), adjustments: [] });
    await settle();
    http.expectOne('/api/v1/cart').flush(cart(3));
    await view;

    expect(readGuestCart()).toEqual({ items: [], pending: null });
  });

  it('never gives one customer the lines sent for another', async () => {
    writeGuestCart({
      items: [],
      pending: { key: 'old', userId: 'someone-else', items: [{ variantId: 7, quantity: 2 }] },
    });

    await signIn();

    expect(merges()).toHaveLength(0);
    expect(readGuestCart().pending).toBeNull();
  });

  it('says what a merge changed', async () => {
    await firstValueFrom(service.add(7, 2, 9));
    await signIn();
    const change = { variantId: 7, productName: 'Lamp', reason: 'capped', quantity: 1 };
    merges()[0].flush({ cart: cart(1), adjustments: [change] });
    await settle();

    expect(service.adjustments()).toEqual([change]);
    expect(TestBed.inject(ToastService).toasts()[0].message).toBe('storefront.cart.mergeChanged');
  });

  it('gives an administrator no cart and leaves the browser as it was', async () => {
    await firstValueFrom(service.add(7, 2, 9));

    await signIn('Admin');

    expect(service.shopper()).toBe('none');
    expect(service.count()).toBe(0);
    expect(merges()).toHaveLength(0);
    expect(readGuestCart().items).toHaveLength(1);
  });
});
