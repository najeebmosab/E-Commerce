import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { rxResource, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, concatMap, of, Subject, catchError, map } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { Cart, CartLine, MAX_QUANTITY } from '../../../core/cart/cart.models';
import { CartService } from '../../../core/cart/cart.service';
import { smallPicture } from '../../../core/catalog/media';
import { FormatService } from '../../../core/i18n/format.service';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { Price } from '../../../shared/ui/display/price';
import { StockIndicator } from '../../../shared/ui/display/stock-indicator';
import { EmptyState } from '../../../shared/ui/feedback/empty-state';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { QuantityStepper } from '../../../shared/ui/forms/quantity-stepper';

interface Change {
  work: () => Observable<Cart>;
  line: number;
  done?: () => void;
}

/** PG-S04: review and adjust the cart. Checkout arrives with its own page, so there is no button yet. */
@Component({
  selector: 'app-cart-page',
  imports: [
    FormsModule,
    RouterLink,
    TranslatePipe,
    Price,
    StockIndicator,
    EmptyState,
    Notice,
    ResourceState,
    QuantityStepper,
  ],
  templateUrl: './cart.page.html',
  styleUrl: './cart.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartPage {
  protected readonly carts = inject(CartService);
  protected readonly format = inject(FormatService);
  private readonly language = inject(LanguageService);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly cart = rxResource({
    params: () =>
      this.carts.shopper() === 'none'
        ? undefined
        : { owner: this.carts.owner(), language: this.language.current().code },
    stream: () => this.carts.view(),
  });
  protected readonly shown = computed(() => (this.cart.hasValue() ? this.cart.value() : null));
  protected readonly empty = computed(() => this.shown()?.lines.length === 0);
  protected readonly blocked = computed(
    () => this.shown()?.lines.some((line) => line.issue === 'unavailable') ?? false,
  );
  protected readonly priceChanges = computed(
    () => this.shown()?.lines.filter((line) => line.previousUnitPrice !== null) ?? [],
  );
  protected readonly capped = computed(
    () => this.shown()?.lines.filter((line) => line.issue === 'quantity_capped') ?? [],
  );
  /** How much of the way to free delivery, from 0 to 1. */
  protected readonly progress = computed(() => {
    const cart = this.shown();
    if (!cart || cart.freeDeliveryRemaining === null) {
      return 1;
    }
    return cart.subtotal / (cart.subtotal + cart.freeDeliveryRemaining);
  });

  protected readonly pending = signal(0);
  /** Raised after a refused change, so that the steppers are drawn again from what the cart holds. */
  protected readonly revision = signal(0);
  private readonly changes = new Subject<Change>();

  protected readonly picture = smallPicture;

  constructor() {
    // One change at a time, in the order made; only the answer to the last one is drawn.
    this.changes
      .pipe(
        concatMap((change) =>
          change.work().pipe(
            map((cart) => ({ change, cart, error: null as unknown })),
            catchError((error: unknown) => of({ change, cart: null, error })),
          ),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(({ change, cart, error }) => {
        this.pending.update((n) => n - 1);
        if (cart) {
          if (this.pending() === 0) {
            this.cart.value.set(cart);
          }
          change.done?.();
          return;
        }
        this.toasts.show(this.failureKey(error), { kind: 'danger' });
        this.revision.update((n) => n + 1);
        this.cart.reload();
      });
  }

  protected most(line: CartLine): number {
    return Math.min(line.availableQuantity, MAX_QUANTITY);
  }

  protected setQuantity(line: CartLine, quantity: number): void {
    this.make(line.variantId, () => this.carts.setQuantity(line.variantId, quantity));
  }

  protected remove(line: CartLine, position: number): void {
    const item = { variantId: line.variantId, quantity: line.quantity };
    this.make(
      line.variantId,
      () => this.carts.remove(line.variantId),
      () => {
        // The button that had the focus is gone.
        this.host.nativeElement.ownerDocument.getElementById('main')?.focus({ preventScroll: true });
        this.toasts.show('storefront.cart.removed', {
          action:
            line.issue === 'unavailable'
              ? null
              : {
                  label: 'storefront.cart.undo',
                  run: () =>
                    this.make(line.variantId, () => this.carts.restore(item, position)),
                },
        });
      },
    );
  }

  private make(line: number, work: () => Observable<Cart>, done?: () => void): void {
    this.pending.update((n) => n + 1);
    this.changes.next({ line, work, done });
  }

  private failureKey(error: unknown): string {
    const code = error instanceof ApiError ? error.code : '';
    return ['quantity_exceeds_stock', 'cart_item_unavailable', 'rate_limited'].includes(code)
      ? `storefront.cart.failure.${code}`
      : 'storefront.cart.failure.unknown';
  }
}
