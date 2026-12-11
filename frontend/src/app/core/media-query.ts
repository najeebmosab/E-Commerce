import { DOCUMENT, DestroyRef, Signal, inject, signal } from '@angular/core';

/** Whether a CSS media query matches now, kept up to date. Call in a field initialiser. */
export function mediaQuery(query: string): Signal<boolean> {
  const list = inject(DOCUMENT).defaultView?.matchMedia?.(query);
  const matches = signal(list?.matches ?? false);
  if (list) {
    const update = (event: MediaQueryListEvent) => matches.set(event.matches);
    list.addEventListener('change', update);
    inject(DestroyRef).onDestroy(() => list.removeEventListener('change', update));
  }
  return matches.asReadonly();
}

/** The width from which the design shows its desktop layout. Matches `$desktop` in the styles. */
export const DESKTOP = '(min-width: 64em)';
