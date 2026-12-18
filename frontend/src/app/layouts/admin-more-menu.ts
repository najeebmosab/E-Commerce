import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { ADMIN_ENTRIES, MORE_ENTRIES } from './navigation';
import { DialogService } from '../shared/ui/overlays/dialog.service';
import { SheetFrame } from '../shared/ui/overlays/sheet-frame';
import { SignOutButton } from '../shared/ui/sign-out-button';

export const ADMIN_MORE_TITLE_ID = 'admin-more-title';

/** What does not fit in the tab bar. New sections are listed here as their pages are built. */
@Component({
  selector: 'app-admin-more-menu',
  imports: [RouterLink, TranslatePipe, SheetFrame, SignOutButton],
  template: `
    <app-sheet-frame title="admin.nav.more" [titleId]="titleId" (closed)="modal.dismiss()">
      <ul>
        @for (entry of more; track entry.id) {
          <li>
            <a [routerLink]="entry.link">
              <i class="bi" [class]="entry.icon" aria-hidden="true"></i>
              {{ entry.label | translate }}
            </a>
          </li>
        }
        <li>
          <a routerLink="/profile">
            <i class="bi bi-person" aria-hidden="true"></i>
            {{ 'storefront.nav.account' | translate }}
          </a>
        </li>
        <li>
          <a routerLink="/">
            <i class="bi bi-shop" aria-hidden="true"></i>
            {{ 'admin.viewStore' | translate }}
          </a>
        </li>
        <li>
          <button type="button" data-testid="more-preferences" (click)="preferences()">
            <i class="bi bi-sliders" aria-hidden="true"></i>
            {{ 'common.preferences' | translate }}
          </button>
        </li>
      </ul>
      <app-sign-out-button />
    </app-sheet-frame>
  `,
  styles: `
    ul {
      margin: 0 0 var(--space-4);
      padding: 0;
      list-style: none;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    a,
    button {
      display: flex;
      align-items: center;
      gap: 0.875rem;
      width: 100%;
      min-height: 3.5rem;
      padding: 0;
      border: 0;
      background: transparent;
      color: var(--ink);
      font-weight: var(--fw-semibold);
      text-align: start;
      text-decoration: none;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminMoreMenu {
  protected readonly more = ADMIN_ENTRIES.filter((entry) => MORE_ENTRIES.includes(entry.id));
  readonly titleId = ADMIN_MORE_TITLE_ID;
  protected readonly modal = inject(NgbActiveModal);
  private readonly dialogs = inject(DialogService);

  protected preferences(): void {
    this.modal.dismiss();
    this.dialogs.openPreferences();
  }
}
