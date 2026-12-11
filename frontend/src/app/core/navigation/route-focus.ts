import { DOCUMENT, Injectable, Injector, afterNextRender, inject } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { distinctUntilChanged, filter, map, skip } from 'rxjs';

/**
 * After moving to another page, puts the focus on its heading, so that keyboard and screen reader
 * users start at the new content instead of wherever the old link was. Not on the first page, and
 * not when only the query string changes (a filter or a page number).
 */
@Injectable({ providedIn: 'root' })
export class RouteFocus {
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);

  start(): void {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        map((event) => event.urlAfterRedirects.split(/[?#]/)[0]),
        distinctUntilChanged(),
        skip(1),
      )
      .subscribe(() => afterNextRender(() => this.focusHeading(), { injector: this.injector }));
  }

  private focusHeading(): void {
    const main = this.document.getElementById('main');
    // A page may already have placed the focus inside itself.
    if (!main || main.contains(this.document.activeElement)) {
      return;
    }
    const target = main.querySelector<HTMLElement>('h1') ?? main;
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
}
