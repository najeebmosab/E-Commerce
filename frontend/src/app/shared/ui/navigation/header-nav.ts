import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NavItem } from './nav-item';

/** The links in the store header on wide screens. Phones use the tab bar. */
@Component({
  selector: 'app-header-nav',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav [attr.aria-label]="label() | translate">
      @for (item of items(); track item.id) {
        @if (item.link !== undefined) {
          <a
            [routerLink]="item.link"
            routerLinkActive
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
            >{{ item.label | translate }}</a
          >
        } @else {
          <button
            type="button"
            [attr.aria-current]="item.id === current() ? 'page' : null"
            (click)="picked.emit(item)"
          >
            {{ item.label | translate }}
          </button>
        }
      }
    </nav>
  `,
  styles: `
    :host {
      display: none;
    }
    nav {
      display: flex;
      gap: var(--space-1);
    }
    nav > * {
      display: flex;
      align-items: center;
      min-height: var(--target);
      padding-inline: 0.875rem;
      border: 0;
      border-radius: var(--r-pill);
      background: transparent;
      color: var(--ink);
      font-size: var(--fs-m);
      font-weight: var(--fw-semibold);
      text-decoration: none;
      white-space: nowrap;
    }
    nav > *:hover {
      background: var(--surface-2);
    }
    [aria-current='page'] {
      background: var(--brand-soft);
      color: var(--brand-text);
    }
    @media (min-width: 64em) {
      :host {
        display: block;
      }
    }
    :host(.embedded) {
      display: block;
    }
    :host(.embedded) nav {
      flex-wrap: wrap;
    }
  `,
  host: { '[class.embedded]': 'embedded()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeaderNav {
  /** Translation key naming the navigation. */
  readonly label = input.required<string>();
  readonly items = input.required<readonly NavItem[]>();
  readonly current = input<string | null>(null);
  readonly embedded = input(false);
  readonly picked = output<NavItem>();
}
