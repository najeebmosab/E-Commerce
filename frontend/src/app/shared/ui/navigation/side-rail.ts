import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Logo } from '../logo';
import { NavItem } from './nav-item';

/**
 * The dark column of the administration area on wide screens: the brand, the sections and, at the
 * bottom, the way back to the store (project it with the `railFooter` attribute).
 */
@Component({
  selector: 'app-side-rail',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, Logo],
  template: `
    <div class="inner">
      <app-logo />
      <nav [attr.aria-label]="label() | translate">
        @for (item of items(); track item.id) {
          @if (item.link !== undefined) {
            <a
              class="entry"
              [routerLink]="item.link"
              routerLinkActive
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: item.exact ?? false }"
            >
              <i class="bi" [class]="item.icon" aria-hidden="true"></i>
              <span>{{ item.label | translate }}</span>
            </a>
          } @else {
            <button
              type="button"
              class="entry"
              [attr.data-nav]="item.id"
              [attr.aria-current]="item.id === current() ? 'page' : null"
              (click)="picked.emit(item)"
            >
              <i class="bi" [class]="item.icon" aria-hidden="true"></i>
              <span>{{ item.label | translate }}</span>
            </button>
          }
        }
      </nav>
      <div class="foot"><ng-content select="[railFooter]" /></div>
    </div>
  `,
  styleUrl: './side-rail.scss',
  host: { '[class.embedded]': 'embedded()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SideRail {
  /** Translation key naming the navigation. */
  readonly label = input.required<string>();
  readonly items = input.required<readonly NavItem[]>();
  readonly current = input<string | null>(null);
  /** Drawn at its natural height, at any width: for demonstrations. */
  readonly embedded = input(false);
  readonly picked = output<NavItem>();
}
