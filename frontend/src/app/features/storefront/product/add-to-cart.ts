import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiError } from '../../../core/api/api-error';
import { MAX_QUANTITY } from '../../../core/cart/cart.models';
import { AddOutcome, CartService } from '../../../core/cart/cart.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { Price } from '../../../shared/ui/display/price';
import { QuantityStepper } from '../../../shared/ui/forms/quantity-stepper';

/** Choose how many and add the chosen variant to the cart. Administrators, who do not buy, see nothing. */
@Component({
  selector: 'app-add-to-cart',
  imports: [FormsModule, TranslatePipe, Price, QuantityStepper],
  template: `
    @if (carts.shopper() !== 'none') {
      <div class="buy" data-testid="buy-bar">
        @if (available() > 0) {
          <app-quantity-stepper
            [ngModel]="quantity()"
            (ngModelChange)="quantity.set($event)"
            [max]="most()"
          />
        }
        <button
          type="button"
          class="btn btn-primary"
          data-testid="add-to-cart"
          [disabled]="available() === 0"
          [attr.aria-busy]="pending()"
          (click)="add()"
        >
          @if (pending()) {
            <span class="spinner-border spinner-border-sm" aria-hidden="true"></span>
          }
          @if (available() > 0) {
            <span>{{ 'storefront.product.addToCart' | translate }}</span>
            <app-price [amount]="price() * quantity()" />
          } @else {
            <span>{{ 'common.ui.stock.out' | translate }}</span>
          }
        </button>
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .buy {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      margin-block-end: var(--space-4);
    }
    .btn {
      display: inline-flex;
      flex: 1 1 auto;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: var(--space-2);
      min-height: var(--tap);
    }
    /* A buy bar fixed above the tab bar on phones (PG-S03). */
    @media (max-width: 63.99em) {
      .buy {
        position: fixed;
        z-index: 1025;
        inset-inline: 0;
        /* Reaches under the tab bar, so that the page never shows between the two. */
        bottom: calc(var(--tabbar) + var(--safe-b) - var(--space-2));
        margin: 0;
        padding: var(--space-2) var(--gutter) var(--space-4);
        background: var(--surface);
        border-top: 1px solid var(--line);
      }
      /* Room for the bar, so that it never covers the end of the page. */
      :host:has(.buy) {
        height: 0;
      }
    }
    @media (max-width: 63.99em) and (max-height: 31.99em) {
      .buy {
        position: static;
        padding-inline: 0;
      }
      :host:has(.buy) {
        height: auto;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddToCart {
  protected readonly carts = inject(CartService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly variantId = input.required<number>();
  readonly price = input.required<number>();
  readonly available = input.required<number>();
  /** The stock turned out to differ from what the page shows. */
  readonly stale = output<void>();

  protected readonly most = computed(() => Math.min(this.available(), MAX_QUANTITY));
  /** Starts again at one for another variant. */
  protected readonly quantity = linkedSignal({
    source: () => this.variantId(),
    computation: () => 1,
  });
  protected readonly pending = signal(false);

  protected add(): void {
    // Not disabled while pending, so that the keyboard keeps its place; a second press does nothing.
    if (this.pending()) {
      return;
    }
    this.pending.set(true);
    this.carts
      .add(this.variantId(), Math.min(this.quantity(), this.most()), this.available())
      .subscribe({
        next: (outcome) => this.report(outcome),
        error: (error: unknown) => {
          const code = error instanceof ApiError ? error.code : '';
          if (code === 'quantity_exceeds_stock') {
            this.report('limit');
          } else if (code === 'cart_item_unavailable' || code === 'not_found') {
            this.report('unavailable');
          } else {
            this.report('failed');
          }
        },
      });
  }

  private report(outcome: AddOutcome): void {
    this.pending.set(false);
    if (outcome === 'added') {
      this.quantity.set(1);
      this.toasts.show('storefront.product.added', {
        action: {
          label: 'storefront.cart.view',
          run: () => void this.router.navigateByUrl('/cart'),
        },
      });
      return;
    }
    this.toasts.show(`storefront.product.addFailure.${outcome}`, { kind: 'danger' });
    if (outcome === 'limit' || outcome === 'unavailable') {
      this.stale.emit();
    }
  }
}
