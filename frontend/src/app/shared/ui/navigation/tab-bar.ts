import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NavItem } from './nav-item';

/** The bar at the bottom of a phone screen. Hidden from 64em, where navigation is elsewhere. */
@Component({
  selector: 'app-tab-bar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav class="tabbar" [attr.aria-label]="label() | translate">
      @for (item of items(); track item.id) {
        @if (item.link !== undefined) {
          <a
            [routerLink]="item.link"
            routerLinkActive
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
          >
            <span class="pill">
              <i class="bi" [class]="item.icon" aria-hidden="true"></i>
              @if (item.badge) {
                <span class="count">{{ item.badge }}</span>
              }
            </span>
            <span class="word">{{ item.label | translate }}</span>
          </a>
        } @else {
          <button
            type="button"
            [attr.data-nav]="item.id"
            [attr.aria-current]="item.id === current() ? 'page' : null"
            (click)="picked.emit(item)"
          >
            <span class="pill">
              <i class="bi" [class]="item.icon" aria-hidden="true"></i>
              @if (item.badge) {
                <span class="count">{{ item.badge }}</span>
              }
            </span>
            <span class="word">{{ item.label | translate }}</span>
          </button>
        }
      }
    </nav>
  `,
  styleUrl: './tab-bar.scss',
  host: { '[class.embedded]': 'embedded()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TabBar {
  /** Translation key naming the navigation. */
  readonly label = input.required<string>();
  readonly items = input.required<readonly NavItem[]>();
  /** The id of the current entry, for entries that are not links. */
  readonly current = input<string | null>(null);
  /** Drawn where it is placed, at any width: for demonstrations. */
  readonly embedded = input(false);
  readonly picked = output<NavItem>();
}
