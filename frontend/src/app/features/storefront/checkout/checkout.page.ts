import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AccountApi, Address } from '../../../core/account/account.api';
import { ApiError } from '../../../core/api/api-error';
import { CartService } from '../../../core/cart/cart.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { OrdersApi } from '../../../core/orders/orders.api';
import { OrderLine, PaymentMethod, Quote } from '../../../core/orders/orders.models';
import { AddressDialog, ADDRESS_TITLE_ID } from '../../account/address-dialog';
import { OrderLines } from '../../../shared/ui/display/order-lines';
import { OrderTotals } from '../../../shared/ui/display/order-totals';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { EmptyState } from '../../../shared/ui/feedback/empty-state';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { RadioCard, RadioCards } from '../../../shared/ui/forms/radio-cards';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';

type QuoteState = 'loading' | 'ready' | 'failed';

const FAILURES = [
  'cart_empty',
  'out_of_stock',
  'total_changed',
  'coupon_invalid',
  'validation_failed',
  'idempotency_key_reused',
  'rate_limited',
  'network_error',
  'forbidden',
];

/** PG-S05: where to, how to pay, which coupon, then place the order. The server prices everything. */
@Component({
  selector: 'app-checkout-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    OrderLines,
    OrderTotals,
    StatusChip,
    EmptyState,
    Notice,
    ResourceState,
    RadioCards,
  ],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPage {
  private readonly orders = inject(OrdersApi);
  private readonly account = inject(AccountApi);
  private readonly carts = inject(CartService);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  protected readonly addresses = rxResource({
    params: () => ({ owner: this.carts.owner() }),
    stream: () => this.account.addresses(),
  });
  protected readonly addressList = computed<readonly Address[]>(() =>
    this.addresses.hasValue() ? this.addresses.value() : [],
  );
  protected readonly addressId = signal<number | null>(null);

  protected readonly quote = signal<Quote | null>(null);
  protected readonly quoteState = signal<QuoteState>('loading');
  /** The coupon the server accepted. Only this one is ever sent with the order. */
  protected readonly appliedCode = signal<string | null>(null);
  protected readonly couponInput = new FormControl('', { nonNullable: true });
  protected readonly couponProblem = signal<string | null>(null);
  protected readonly couponPending = signal(false);

  protected readonly method = new FormControl<string>('CashOnDelivery', { nonNullable: true });
  protected readonly methods: readonly RadioCard[] = [
    {
      value: 'CashOnDelivery',
      title: 'storefront.checkout.cod',
      note: 'storefront.checkout.codNote',
      icon: 'bi-cash-coin',
    },
    {
      value: 'Electronic',
      title: 'storefront.checkout.electronic',
      note: 'storefront.checkout.electronicNote',
      icon: 'bi-credit-card',
    },
  ];

  protected readonly placing = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly shortLines = signal<
    { variantId: number; requested: number; available: number }[]
  >([]);
  protected readonly changedTotal = signal(false);

  protected readonly reviewLines = computed<OrderLine[]>(
    () =>
      this.quote()?.lines.map((line) => ({
        variantId: line.variantId,
        sku: '',
        productName: line.productName,
        options: line.options,
        imageUrl: line.image?.url ?? null,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        lineTotal: line.lineTotal,
      })) ?? [],
  );
  protected readonly canPlace = computed(
    () =>
      this.quoteState() === 'ready' &&
      !!this.quote()?.lines.length &&
      this.addressId() !== null &&
      !this.blocked(),
  );
  protected readonly blocked = computed(
    () => this.quote()?.lines.some((line) => line.issue === 'unavailable' || line.issue === 'quantity_capped') ?? false,
  );

  /** One key per distinct request: the same key with another body would be refused. */
  private attempt: { signature: string; key: string } | null = null;

  constructor() {
    // Reload the quote when the account or the language changes (names are translated by the server).
    effect(() => {
      this.language.current();
      this.carts.owner();
      untracked(() => this.refresh());
    });
    // Preselect the default address once, and again if the chosen one disappears.
    effect(() => {
      const list = this.addressList();
      untracked(() => {
        const chosen = this.addressId();
        if (chosen === null || !list.some((address) => address.id === chosen)) {
          this.addressId.set((list.find((address) => address.isDefault) ?? list[0])?.id ?? null);
        }
      });
    });
  }

  protected refresh(): void {
    this.quoteState.set('loading');
    this.orders.quote(this.appliedCode()).subscribe({
      next: (quote) => {
        this.quote.set(quote);
        this.quoteState.set('ready');
      },
      error: (error: unknown) => {
        if (error instanceof ApiError && error.code === 'coupon_invalid' && this.appliedCode()) {
          // The coupon stopped being usable since it was applied.
          this.dropCoupon(error);
          this.refresh();
          return;
        }
        this.quoteState.set('failed');
      },
    });
  }

  protected applyCoupon(): void {
    const code = this.couponInput.value.trim();
    if (!code || this.couponPending()) {
      return;
    }
    this.couponProblem.set(null);
    this.couponPending.set(true);
    this.orders.quote(code).subscribe({
      next: (quote) => {
        this.couponPending.set(false);
        this.quote.set(quote);
        this.appliedCode.set(quote.couponCode);
        this.couponInput.setValue('');
        this.changedTotal.set(false);
      },
      error: (error: unknown) => {
        this.couponPending.set(false);
        this.couponProblem.set(this.couponKey(error));
      },
    });
  }

  protected removeCoupon(): void {
    this.appliedCode.set(null);
    this.couponProblem.set(null);
    this.refresh();
  }

  protected addAddress(): void {
    const dialog = this.dialogs.open(AddressDialog, { titleId: ADDRESS_TITLE_ID });
    (dialog.componentInstance as AddressDialog).start(null);
    dialog.result.then(
      () => this.addresses.reload(),
      () => undefined,
    );
  }

  protected place(): void {
    const quote = this.quote();
    const addressId = this.addressId();
    if (this.placing() || !quote || addressId === null) {
      return;
    }
    this.failure.set(null);
    this.shortLines.set([]);
    this.changedTotal.set(false);
    this.placing.set(true);
    const input = {
      addressId,
      paymentMethod: this.method.value as PaymentMethod,
      couponCode: quote.couponCode,
      expectedTotal: quote.total,
    };
    this.orders.place(input, this.keyFor(input)).subscribe({
      next: (order) => {
        this.carts.cleared();
        const pay = order.paymentMethod === 'Electronic' && order.canPay;
        void this.router.navigate(pay ? ['/pay', order.orderNumber] : ['/orders', order.orderNumber], {
          queryParams: pay ? {} : { placed: 1 },
        });
      },
      error: (error: unknown) => {
        this.placing.set(false);
        this.failed(error);
      },
    });
  }

  private failed(error: unknown): void {
    const code = error instanceof ApiError ? error.code : '';
    this.failure.set(FAILURES.includes(code) ? code : 'unknown');
    if (!(error instanceof ApiError)) {
      return;
    }
    if (code === 'total_changed') {
      // The server sends the price it now works out; show it, and let the customer decide again.
      this.quote.set(error.extras['quote'] as Quote);
      this.appliedCode.set((error.extras['quote'] as Quote).couponCode);
      this.changedTotal.set(true);
    } else if (code === 'out_of_stock') {
      this.shortLines.set(
        (error.extras['lines'] as { variantId: number; requested: number; available: number }[]) ?? [],
      );
      this.refresh();
    } else if (code === 'coupon_invalid') {
      this.dropCoupon(error);
      this.refresh();
    }
  }

  private dropCoupon(error: unknown): void {
    this.appliedCode.set(null);
    this.couponProblem.set(this.couponKey(error));
  }

  private couponKey(error: unknown): string {
    if (error instanceof ApiError && error.code === 'coupon_invalid') {
      const reason = error.extras['reason'];
      return `storefront.checkout.coupon.${typeof reason === 'string' ? reason : 'not_found'}`;
    }
    return error instanceof ApiError && error.code === 'rate_limited'
      ? 'storefront.checkout.coupon.rate_limited'
      : 'storefront.checkout.coupon.failed';
  }

  private keyFor(input: object): string {
    const signature = JSON.stringify(input);
    if (this.attempt?.signature !== signature) {
      this.attempt = { signature, key: crypto.randomUUID() };
    }
    return this.attempt.key;
  }

  protected availableOf(variantId: number): number {
    return this.shortLines().find((line) => line.variantId === variantId)?.available ?? 0;
  }
}
