import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, concatMap, defer, firstValueFrom, from, map, of, tap } from 'rxjs';
import { ApiError } from '../api/api-error';
import { AuthService } from '../auth/auth.service';
import { ToastService } from '../notifications/toast.service';
import { CartApi } from './cart.api';
import { Cart, CartItem, MAX_LINES, MAX_QUANTITY, MergeAdjustment, itemCount } from './cart.models';
import { GUEST_CART_KEY, StoredCart, readGuestCart, writeGuestCart } from './guest-cart';

/** Administrators do not buy. Everyone else is a customer or not yet signed in. */
export type Shopper = 'guest' | 'customer' | 'none';

export type AddOutcome = 'added' | 'limit' | 'full' | 'unavailable' | 'failed';

/**
 * The cart, wherever it is kept: in the browser for a guest, on the server for a customer. After sign-in
 * the browser's lines are merged into the account and forgotten here.
 */
@Injectable({ providedIn: 'root' })
export class CartService {
  private readonly api = inject(CartApi);
  private readonly auth = inject(AuthService);
  private readonly toasts = inject(ToastService);
  private readonly router = inject(Router);

  readonly shopper = computed<Shopper>(() => {
    const user = this.auth.user();
    return !user ? 'guest' : user.role === 'Customer' ? 'customer' : 'none';
  });
  /** The signed-in customer, so that a page reloads when the account changes. */
  readonly owner = computed(() =>
    this.shopper() === 'customer' ? (this.auth.user()?.id ?? null) : null,
  );

  private readonly guestItems = signal<CartItem[]>(readGuestCart().items);
  private readonly customerCount = signal(0);
  private readonly merged = signal<readonly MergeAdjustment[]>([]);
  /** What a merge changed, until the customer has seen it (BR-CART-03). */
  readonly adjustments = this.merged.asReadonly();
  /** Items in the cart, for the navigation. */
  readonly count = computed(() => {
    const shopper = this.shopper();
    return shopper === 'guest'
      ? itemCount(this.guestItems())
      : shopper === 'customer'
        ? this.customerCount()
        : 0;
  });

  /** The work of bringing the browser's lines into the account, one run at a time. */
  private syncing: Promise<void> = Promise.resolve();

  constructor() {
    // Signing in, registering and restoring a session all end here; so does signing out.
    effect(() => {
      const owner = this.owner();
      untracked(() => {
        this.customerCount.set(0);
        this.merged.set([]);
        this.guestItems.set(readGuestCart().items);
        if (owner) {
          this.sync().then(
            () => this.loadCount(),
            () => undefined,
          );
        }
      });
    });
    // Another tab changed the guest cart.
    const onStorage = (event: StorageEvent) => {
      if (event.key === GUEST_CART_KEY || event.key === null) {
        this.guestItems.set(readGuestCart().items);
      }
    };
    globalThis.addEventListener?.('storage', onStorage);
    inject(DestroyRef).onDestroy(() => globalThis.removeEventListener?.('storage', onStorage));
  }

  /** The cart as it is now, priced by the server. */
  view(): Observable<Cart> {
    if (this.shopper() === 'customer') {
      return from(this.sync().catch(() => undefined)).pipe(
        concatMap(() => this.api.get()),
        tap((cart) => this.counted(cart)),
      );
    }
    return defer(() => {
      const items = readGuestCart().items;
      return this.api.preview(items).pipe(tap((cart) => this.prune(items, cart)));
    });
  }

  add(variantId: number, quantity: number, available: number): Observable<AddOutcome> {
    if (this.shopper() === 'guest') {
      return of(this.addAsGuest(variantId, quantity, available));
    }
    return from(this.sync().catch(() => undefined)).pipe(
      concatMap(() => this.api.add({ variantId, quantity })),
      tap((cart) => this.counted(cart)),
      map((): AddOutcome => 'added'),
    );
  }

  setQuantity(variantId: number, quantity: number): Observable<Cart> {
    if (this.shopper() === 'customer') {
      return this.api.setQuantity(variantId, quantity).pipe(tap((cart) => this.counted(cart)));
    }
    return defer(() => {
      this.change((items) =>
        items.map((item) => (item.variantId === variantId ? { variantId, quantity } : item)),
      );
      return this.view();
    });
  }

  remove(variantId: number): Observable<Cart> {
    if (this.shopper() === 'customer') {
      return this.api.remove(variantId).pipe(tap((cart) => this.counted(cart)));
    }
    return defer(() => {
      this.change((items) => items.filter((item) => item.variantId !== variantId));
      return this.view();
    });
  }

  /** Puts a removed line back: where it was for a guest, at the end for a customer. */
  restore(item: CartItem, position: number): Observable<Cart> {
    if (this.shopper() === 'customer') {
      return this.api.add(item).pipe(tap((cart) => this.counted(cart)));
    }
    return defer(() => {
      this.change((items) => {
        const others = items.filter((other) => other.variantId !== item.variantId);
        others.splice(position, 0, item);
        return others;
      });
      return this.view();
    });
  }

  dismissAdjustments(): void {
    this.merged.set([]);
  }

  private addAsGuest(variantId: number, quantity: number, available: number): AddOutcome {
    const items = readGuestCart().items;
    const line = items.find((item) => item.variantId === variantId);
    const total = (line?.quantity ?? 0) + quantity;
    if (total > Math.min(available, MAX_QUANTITY)) {
      return 'limit';
    }
    if (!line && items.length >= MAX_LINES) {
      return 'full';
    }
    this.change(() =>
      line
        ? items.map((item) => (item === line ? { variantId, quantity: total } : item))
        : [...items, { variantId, quantity }],
    );
    return 'added';
  }

  private change(edit: (items: CartItem[]) => CartItem[]): void {
    const stored = readGuestCart();
    this.store({ ...stored, items: edit(stored.items) });
  }

  private store(cart: StoredCart): void {
    writeGuestCart(cart);
    this.guestItems.set(cart.items);
  }

  /** A variant that no longer exists has no line in the answer, so it leaves the browser too. */
  private prune(sent: CartItem[], cart: Cart): void {
    const known = new Set(cart.lines.map((line) => line.variantId));
    const gone = sent.filter((item) => !known.has(item.variantId)).map((item) => item.variantId);
    if (gone.length) {
      this.change((items) => items.filter((item) => !gone.includes(item.variantId)));
    }
  }

  /** An order took everything in the cart. */
  cleared(): void {
    this.customerCount.set(0);
  }

  private counted(cart: Cart): void {
    this.customerCount.set(itemCount(cart.lines));
  }

  private loadCount(): void {
    if (this.owner()) {
      this.api.get().subscribe({
        next: (cart) => this.counted(cart),
        // The navigation then shows no number; the cart page reports its own failure.
        error: () => undefined,
      });
    }
  }

  private sync(): Promise<void> {
    const run = this.syncing.catch(() => undefined).then(() => this.mergeGuestCart());
    this.syncing = run;
    return run;
  }

  private async mergeGuestCart(): Promise<void> {
    // Lines still waiting go first, under their own key; whatever was added since follows.
    for (let round = 0; round < 2; round++) {
      const userId = this.owner();
      if (!userId) {
        return;
      }
      let stored = readGuestCart();
      // Sent for someone else and never confirmed: they are not this account's to have.
      if (stored.pending && stored.pending.userId !== userId) {
        stored = { ...stored, pending: null };
        this.store(stored);
      }
      if (!stored.pending) {
        if (!stored.items.length) {
          return;
        }
        stored = {
          items: [],
          pending: { key: crypto.randomUUID(), userId, items: stored.items },
        };
        this.store(stored);
      }
      const pending = stored.pending!;
      try {
        const result = await firstValueFrom(this.api.merge(pending.key, pending.items));
        this.forget(pending.key);
        this.counted(result.cart);
        this.report(result.adjustments);
      } catch (error) {
        // A refused request would be refused forever. Anything else is tried again later.
        if (error instanceof ApiError && error.status === 400) {
          this.forget(pending.key);
        }
        this.toasts.show('storefront.cart.mergeFailed', { kind: 'danger' });
        throw error;
      }
    }
  }

  private forget(key: string): void {
    const stored = readGuestCart();
    if (stored.pending?.key === key) {
      this.store({ ...stored, pending: null });
    }
  }

  private report(adjustments: MergeAdjustment[]): void {
    if (!adjustments.length) {
      return;
    }
    this.merged.update((all) => [...all, ...adjustments]);
    this.toasts.show('storefront.cart.mergeChanged', {
      kind: 'info',
      action: {
        label: 'storefront.cart.view',
        run: () => void this.router.navigateByUrl('/cart'),
      },
    });
  }
}
