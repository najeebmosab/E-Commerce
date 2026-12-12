import { Injectable, signal } from '@angular/core';

export interface ToastAction {
  /** Translation key. */
  label: string;
  run: () => void;
}

export interface Toast {
  id: number;
  /** Translation key. */
  message: string;
  kind: 'ok' | 'info' | 'danger';
  action: ToastAction | null;
  /** The server's trace number, for support. */
  reference: string | null;
}

export type ToastOptions = Partial<Pick<Toast, 'kind' | 'action' | 'reference'>>;

const SHOW_MS = 4000;
const SHOW_WITH_ACTION_MS = 8000;
const MOST_AT_ONCE = 3;

/** Short messages that appear above the page and need no decision. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private readonly list = signal<readonly Toast[]>([]);
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private next = 0;

  readonly toasts = this.list.asReadonly();
  private readonly outlets = signal<readonly object[]>([]);

  /**
   * One outlet draws the messages at a time: the last one attached, which is the one inside the
   * topmost dialog, or else the page's own. Returns the function that detaches it.
   */
  attach(outlet: object): () => void {
    this.outlets.update((all) => [...all, outlet]);
    return () => this.outlets.update((all) => all.filter((o) => o !== outlet));
  }

  draws(outlet: object): boolean {
    return this.outlets().at(-1) === outlet;
  }

  /** Stops the clock while someone is using the message, so that it does not vanish under them. */
  hold(id: number): void {
    clearTimeout(this.timers.get(id));
  }

  release(id: number): void {
    const toast = this.list().find((t) => t.id === id);
    if (toast) {
      this.schedule(toast);
    }
  }

  /** The same message already on screen is not repeated; its time starts again. */
  show(message: string, options: ToastOptions = {}): number {
    const kind = options.kind ?? 'ok';
    const same = this.list().find((t) => t.message === message && t.kind === kind);
    if (same) {
      this.schedule(same);
      return same.id;
    }

    const toast: Toast = {
      id: ++this.next,
      message,
      kind,
      action: options.action ?? null,
      reference: options.reference ?? null,
    };
    for (const old of this.list().slice(0, Math.max(0, this.list().length - MOST_AT_ONCE + 1))) {
      this.dismiss(old.id);
    }
    this.list.update((all) => [...all, toast]);
    this.schedule(toast);
    return toast.id;
  }

  dismiss(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
    this.list.update((all) => all.filter((t) => t.id !== id));
  }

  /** An error stays until it is dismissed, so that nobody misses it. */
  private schedule(toast: Toast): void {
    clearTimeout(this.timers.get(toast.id));
    if (toast.kind === 'danger') {
      return;
    }
    const wait = toast.action ? SHOW_WITH_ACTION_MS : SHOW_MS;
    this.timers.set(
      toast.id,
      setTimeout(() => this.dismiss(toast.id), wait),
    );
  }
}
