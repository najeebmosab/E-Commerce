import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, map, switchMap, timer } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { OrdersApi } from '../../../core/orders/orders.api';
import { Order, PaymentSession, SCENARIOS, Scenario } from '../../../core/orders/orders.models';
import { Price } from '../../../shared/ui/display/price';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResultScreen } from '../../../shared/ui/feedback/result-screen';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';

type Phase = 'loading' | 'choose' | 'waiting' | 'paid' | 'failed' | 'timeout' | 'unavailable' | 'error';

const POLL_MS = 2000;
/** About a minute: longer than the simulator's own delay. */
const POLL_LIMIT = 30;
const SHORT_POLL_LIMIT = 4;
const KEY_PREFIX = 'pay-key:';

/**
 * PG-S08: the sandbox payment screen. It is a development and demonstration simulator: no card is ever
 * typed, no money moves. The buttons only ask the simulator to send a signed notification; the order is
 * paid when the server has verified and applied that notification, which this page learns by asking.
 */
@Component({
  selector: 'app-pay-page',
  imports: [RouterLink, TranslatePipe, Price, Notice, ResultScreen, ResourceState],
  templateUrl: './pay.page.html',
  styleUrl: './pay.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PayPage {
  private readonly api = inject(OrdersApi);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly orderNumber = toSignal(
    inject(ActivatedRoute).paramMap.pipe(map((params) => params.get('orderNumber') ?? '')),
    { requireSync: true },
  );

  protected readonly scenarios = SCENARIOS;
  protected readonly phase = signal<Phase>('loading');
  protected readonly order = signal<Order | null>(null);
  protected readonly session = signal<PaymentSession | null>(null);
  protected readonly chosen = signal<Scenario | null>(null);
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly retryable = computed(() => this.phase() === 'failed' || this.phase() === 'timeout');

  private polling: Subscription | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.polling?.unsubscribe());
    this.begin();
  }

  protected begin(): void {
    this.phase.set('loading');
    this.problem.set(null);
    this.api.get(this.orderNumber()).subscribe({
      next: (order) => {
        this.order.set(order);
        if (order.paymentStatus === 'Paid') {
          this.phase.set('paid');
        } else if (!order.canPay) {
          this.phase.set('unavailable');
        } else {
          this.start(false);
        }
      },
      error: (error: unknown) =>
        this.phase.set(error instanceof ApiError && error.status === 404 ? 'unavailable' : 'error'),
    });
  }

  /** A new key makes a new session; the same key finds the one already started (a reload keeps its session). */
  private start(fresh: boolean): void {
    const number = this.orderNumber();
    let key = fresh ? null : read(KEY_PREFIX + number);
    if (!key) {
      key = crypto.randomUUID();
      write(KEY_PREFIX + number, key);
    }
    this.api.startPayment(number, key).subscribe({
      next: (session) => {
        this.session.set(session);
        this.phase.set('choose');
      },
      error: (error: unknown) => {
        if (error instanceof ApiError && error.code === 'order_not_payable') {
          this.phase.set('unavailable');
        } else {
          this.phase.set('error');
        }
      },
    });
  }

  protected choose(scenario: Scenario): void {
    const session = this.session();
    if (!session || this.busy()) {
      return;
    }
    this.busy.set(true);
    this.problem.set(null);
    this.chosen.set(scenario);
    this.api.simulate(session.sessionReference, scenario).subscribe({
      next: () => {
        this.busy.set(false);
        this.phase.set('waiting');
        this.poll(scenario === 'timeout' ? SHORT_POLL_LIMIT : POLL_LIMIT);
      },
      error: (error: unknown) => {
        this.busy.set(false);
        this.problem.set(
          error instanceof ApiError && error.code === 'rate_limited'
            ? 'storefront.pay.rateLimited'
            : 'storefront.pay.simulateFailed',
        );
      },
    });
  }

  /** The result arrives at the server as a signed notification; here it is only looked up. */
  private poll(limit: number): void {
    this.polling?.unsubscribe();
    const before = this.order()?.attempts.length ?? 0;
    let rounds = 0;
    this.polling = timer(POLL_MS, POLL_MS)
      .pipe(
        switchMap(() => this.api.get(this.orderNumber())),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe({
        next: (order) => {
          rounds++;
          this.order.set(order);
          const latest = order.attempts[order.attempts.length - 1];
          if (order.paymentStatus === 'Paid') {
            this.finish('paid');
          } else if (order.status === 'Cancelled') {
            this.finish('unavailable');
          } else if (latest && order.attempts.length >= before && latest.status === 'Failed') {
            this.finish('failed');
          } else if (rounds >= limit) {
            this.finish('timeout');
          }
        },
        // A lost answer is not a lost payment: show the "keep waiting" choice instead of a failure.
        error: () => this.finish('timeout'),
      });
  }

  private finish(phase: Phase): void {
    this.polling?.unsubscribe();
    this.phase.set(phase);
    if (phase === 'paid' || phase === 'unavailable' || phase === 'failed') {
      remove(KEY_PREFIX + this.orderNumber());
    }
  }

  protected tryAgain(): void {
    this.phase.set('loading');
    this.chosen.set(null);
    this.start(true);
  }

  protected keepWaiting(): void {
    this.phase.set('waiting');
    this.poll(POLL_LIMIT);
  }
}

function read(key: string): string | null {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Without storage, a reload simply starts a new session.
  }
}
function remove(key: string): void {
  try {
    sessionStorage.removeItem(key);
  } catch {
    // Nothing to forget.
  }
}
