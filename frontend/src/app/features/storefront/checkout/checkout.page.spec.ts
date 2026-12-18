import { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { testProviders } from '../../../../testing/providers';
import { AuthService } from '../../../core/auth/auth.service';
import { Quote } from '../../../core/orders/orders.models';
import { CheckoutPage } from './checkout.page';

const line = {
  variantId: 7,
  productSlug: 'lamp',
  productName: 'Lamp',
  options: 'Rust',
  image: null,
  unitPrice: 100,
  previousUnitPrice: null,
  quantity: 2,
  availableQuantity: 5,
  lineTotal: 200,
  issue: 'none' as const,
};
const quote = (over: Partial<Quote> = {}): Quote => ({
  lines: [line],
  subtotal: 200,
  discount: 0,
  couponCode: null,
  deliveryFee: 30,
  total: 230,
  taxRate: 18,
  taxAmount: 35.08,
  taxIncluded: true,
  paymentRequired: true,
  ...over,
});
const address = (id: number, isDefault: boolean) => ({
  id,
  label: `Home ${id}`,
  recipientName: 'Maya',
  phone: '0501234567',
  city: 'Haifa',
  street: 'Main',
  building: '4',
  postalCode: null,
  notes: null,
  isDefault,
});
const order = (method = 'CashOnDelivery') => ({
  orderNumber: 'EC-1',
  paymentMethod: method,
  canPay: method === 'Electronic',
});

describe('checkout page', () => {
  async function render() {
    TestBed.configureTestingModule({
      providers: [...testProviders, provideRouter([{ path: '**', children: [] }])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CheckoutPage);
    TestBed.tick();
    const element = fixture.nativeElement as HTMLElement;
    const settle = async () => {
      TestBed.tick();
      await fixture.whenStable();
    };
    const quoteRequest = (): TestRequest => http.expectOne('/api/v1/checkout/quote');
    http.expectOne('/api/v1/me/addresses').flush({ items: [address(1, false), address(2, true)] });
    quoteRequest().flush(quote());
    await settle();
    return { fixture, element, http, settle, quoteRequest };
  }

  it('shows what the server priced and preselects the default address', async () => {
    const { element } = await render();

    expect(element.querySelector('[data-testid=total]')?.textContent).toContain('₪230.00');
    expect(element.querySelector('[data-testid=tax]')?.textContent).toContain('₪35.08');
    const chosen = element.querySelectorAll<HTMLInputElement>('[data-testid=address-choice]');
    expect([...chosen].map((input) => input.checked)).toEqual([false, true]);
    expect(element.querySelector('[data-testid=place-order]')).not.toBeNull();
  });

  it('places the order with the total on the screen, a key, and no price of its own', async () => {
    const { element, http, settle } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    element.querySelector<HTMLButtonElement>('[data-testid=place-order]')!.click();
    const request = http.expectOne('/api/v1/orders');
    expect(request.request.body).toEqual({
      addressId: 2,
      paymentMethod: 'CashOnDelivery',
      couponCode: null,
      expectedTotal: 230,
    });
    expect(request.request.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    request.flush(order(), { status: 201, statusText: 'Created' });
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/orders', 'EC-1'], { queryParams: { placed: 1 } });
  });

  it('goes to the sandbox payment screen for an electronic payment', async () => {
    const { element, http, settle } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    element.querySelector<HTMLInputElement>('#payment-method-Electronic')!.click();
    await settle();
    expect(element.querySelector('[data-testid=sandbox-note]')).not.toBeNull();
    element.querySelector<HTMLButtonElement>('[data-testid=place-order]')!.click();
    const request = http.expectOne('/api/v1/orders');
    expect(request.request.body.paymentMethod).toBe('Electronic');
    request.flush(order('Electronic'), { status: 201, statusText: 'Created' });
    await settle();

    expect(navigate).toHaveBeenCalledWith(['/pay', 'EC-1'], { queryParams: {} });
  });

  it('keeps the key for the same request and takes a new one when the request changes', async () => {
    const { element, http, settle } = await render();
    const place = () => element.querySelector<HTMLButtonElement>('[data-testid=place-order]')!.click();

    place();
    const first = http.expectOne('/api/v1/orders');
    const key = first.request.headers.get('Idempotency-Key');
    first.flush(null, { status: 0, statusText: 'offline' });
    await settle();
    expect(element.querySelector('[data-testid=checkout-failure]')).not.toBeNull();

    // The answer was lost, so the same request is sent again with the same key.
    place();
    const again = http.expectOne('/api/v1/orders');
    expect(again.request.headers.get('Idempotency-Key')).toBe(key);
    // The price changed: the server says so and sends the new quote.
    again.flush(
      { code: 'total_changed', quote: quote({ total: 240, deliveryFee: 40 }) },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    expect(element.querySelector('[data-testid=total-changed]')).not.toBeNull();
    expect(element.querySelector('[data-testid=total]')?.textContent).toContain('₪240.00');

    place();
    const changed = http.expectOne('/api/v1/orders');
    expect(changed.request.body.expectedTotal).toBe(240);
    expect(changed.request.headers.get('Idempotency-Key')).not.toBe(key);
    changed.flush(order(), { status: 201, statusText: 'Created' });
  });

  it('names the reason a coupon is refused and keeps the order without it', async () => {
    const { element, http, settle } = await render();

    const input = element.querySelector<HTMLInputElement>('[data-testid=coupon-input]')!;
    input.value = 'OLD10';
    input.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('[data-testid=coupon-apply]')!.click();
    const request = http.expectOne('/api/v1/checkout/quote');
    expect(request.request.body).toEqual({ couponCode: 'OLD10' });
    request.flush({ code: 'coupon_invalid', reason: 'expired' }, { status: 422, statusText: 'Unprocessable' });
    await settle();

    expect(element.querySelector('[data-testid=coupon-problem]')?.textContent).toContain(
      'storefront.checkout.coupon.expired',
    );
    expect(element.querySelector('[data-testid=coupon-applied]')).toBeNull();
    expect(element.querySelector('[data-testid=total]')?.textContent).toContain('₪230.00');
  });

  it('applies a coupon that the server accepts and shows the discount it worked out', async () => {
    const { element, http, settle } = await render();

    const input = element.querySelector<HTMLInputElement>('[data-testid=coupon-input]')!;
    input.value = 'SAVE20';
    input.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('[data-testid=coupon-apply]')!.click();
    http
      .expectOne('/api/v1/checkout/quote')
      .flush(quote({ discount: 40, couponCode: 'SAVE20', total: 190 }));
    await settle();

    expect(element.querySelector('[data-testid=coupon-applied]')?.textContent).toContain('SAVE20');
    expect(element.querySelector('[data-testid=discount]')?.textContent).toContain('₪40.00');
    expect(element.querySelector('[data-testid=total]')?.textContent).toContain('₪190.00');
  });

  it('lists the lines that ran out of stock', async () => {
    const { element, http, settle, quoteRequest } = await render();

    element.querySelector<HTMLButtonElement>('[data-testid=place-order]')!.click();
    http.expectOne('/api/v1/orders').flush(
      { code: 'out_of_stock', lines: [{ variantId: 7, requested: 2, available: 1 }] },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();
    quoteRequest().flush(quote());
    await settle();

    expect(element.querySelector('[data-testid=checkout-failure]')?.textContent).toContain(
      'storefront.checkout.shortLine',
    );
  });

  it('is not usable until an address is chosen', async () => {
    TestBed.configureTestingModule({
      providers: [...testProviders, provideRouter([{ path: '**', children: [] }])],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(CheckoutPage);
    TestBed.tick();
    http.expectOne('/api/v1/me/addresses').flush({ items: [] });
    http.expectOne('/api/v1/checkout/quote').flush(quote());
    await fixture.whenStable();
    TestBed.tick();

    const button = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      '[data-testid=place-order]',
    )!;
    expect(button.disabled).toBe(true);
    expect(TestBed.inject(AuthService).signedIn()).toBe(false);
  });
});
