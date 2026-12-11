import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IsActiveMatchOptions, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

export interface TabLink {
  /** Translation key. */
  label: string;
  link: string;
  queryParams?: Record<string, string>;
}

/** Switches between views of one subject. They are links, so each view has its own address. */
@Component({
  selector: 'app-tabs',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  template: `
    <nav [attr.aria-label]="label() | translate">
      @for (tab of tabs(); track tab.label) {
        <a
          [routerLink]="tab.link"
          [queryParams]="tab.queryParams"
          routerLinkActive
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="match"
          >{{ tab.label | translate }}</a
        >
      }
    </nav>
  `,
  styleUrl: './tabs.scss',
  host: { '[attr.data-variant]': 'variant()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Tabs {
  /** Translation key naming the group. */
  readonly label = input.required<string>();
  readonly tabs = input.required<readonly TabLink[]>();
  readonly variant = input<'line' | 'segmented'>('line');

  protected readonly match: IsActiveMatchOptions = {
    paths: 'exact',
    queryParams: 'exact',
    matrixParams: 'ignored',
    fragment: 'ignored',
  };
}
