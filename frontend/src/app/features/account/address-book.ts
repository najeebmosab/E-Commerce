import { ChangeDetectionStrategy, Component, ElementRef, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { AccountApi, Address, MAX_ADDRESSES } from '../../core/account/account.api';
import { ToastService } from '../../core/notifications/toast.service';
import { StatusChip } from '../../shared/ui/display/status-chip';
import { ResourceState } from '../../shared/ui/feedback/resource-state';
import { DialogService } from '../../shared/ui/overlays/dialog.service';
import { ADDRESS_TITLE_ID, AddressDialog } from './address-dialog';

/** The customer's addresses: at most ten, one of them the default (BR-CHK-02). */
@Component({
  selector: 'app-address-book',
  imports: [TranslatePipe, ResourceState, StatusChip],
  template: `
    <app-resource-state
      skeleton="list"
      emptyIcon="bi-geo-alt"
      emptyHeading="auth.address.none"
      emptyText="auth.address.noneText"
      [loading]="list.isLoading() && !shown()"
      [failed]="!!list.error()"
      [empty]="shown()?.length === 0"
      (retry)="list.reload()"
    >
      <button emptyAction type="button" class="btn btn-primary" (click)="edit(null)">
        {{ 'auth.address.add' | translate }}
      </button>
      @if (shown(); as addresses) {
        <ul>
          @for (address of addresses; track address.id) {
            <li class="panel tessel" data-testid="address">
              <div class="top">
                <h2>
                  <bdi>{{ address.label }}</bdi>
                </h2>
                @if (address.isDefault) {
                  <app-status-chip tone="brand" label="auth.address.default" />
                }
              </div>
              <p>
                <bdi>{{ address.recipientName }}</bdi
                ><br />
                <bdi>{{ address.street }}</bdi
                >, <bdi>{{ address.building }}</bdi
                ><br />
                <bdi>{{ address.city }}</bdi>
                @if (address.postalCode) {
                  <bdi dir="ltr">{{ address.postalCode }}</bdi>
                }
                <br />
                <bdi dir="ltr">{{ address.phone }}</bdi>
                @if (address.notes) {
                  <br />
                  <span class="notes"
                    ><bdi>{{ address.notes }}</bdi></span
                  >
                }
              </p>
              <div class="actions">
                <button
                  type="button"
                  class="btn btn-outline-secondary"
                  data-action="edit"
                  [attr.aria-label]="'auth.address.editNamed' | translate: { name: address.label }"
                  (click)="edit(address)"
                >
                  {{ 'auth.address.editShort' | translate }}
                </button>
                @if (!address.isDefault) {
                  <button
                    type="button"
                    class="btn btn-link"
                    data-action="default"
                    [attr.aria-label]="
                      'auth.address.makeDefaultNamed' | translate: { name: address.label }
                    "
                    (click)="makeDefault(address)"
                  >
                    {{ 'auth.address.makeDefault' | translate }}
                  </button>
                }
                <button
                  type="button"
                  class="icon-btn"
                  data-action="delete"
                  [attr.aria-label]="'auth.address.deleteNamed' | translate: { name: address.label }"
                  (click)="delete(address)"
                >
                  <i class="bi bi-trash" aria-hidden="true"></i>
                </button>
              </div>
            </li>
          }
        </ul>
        @if (full()) {
          <p class="limit">{{ 'auth.address.limit' | translate: { max: most } }}</p>
        } @else {
          <button type="button" class="btn btn-primary" data-testid="add-address" (click)="edit(null)">
            <i class="bi bi-plus-lg" aria-hidden="true"></i>
            {{ 'auth.address.add' | translate }}
          </button>
        }
      }
    </app-resource-state>
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
      gap: var(--space-3);
      margin: 0 0 var(--space-4);
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-direction: column;
      overflow-wrap: anywhere;
    }
    .top {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: var(--space-2);
    }
    h2 {
      margin: 0;
      font-size: var(--fs-l);
    }
    p {
      flex: 1 0 auto;
      margin-block: var(--space-2) var(--space-3);
    }
    .notes,
    .limit {
      color: var(--muted);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-2);
    }
    .actions .btn {
      min-height: var(--target);
    }
    .actions .icon-btn {
      margin-inline-start: auto;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddressBook {
  private readonly api = inject(AccountApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly most = MAX_ADDRESSES;
  protected readonly list = rxResource({ stream: () => this.api.addresses() });
  protected readonly shown = computed(() => (this.list.hasValue() ? this.list.value() : null));
  protected readonly full = computed(() => (this.shown()?.length ?? 0) >= MAX_ADDRESSES);

  protected edit(address: Address | null): void {
    const dialog = this.dialogs.open(AddressDialog, { titleId: ADDRESS_TITLE_ID });
    (dialog.componentInstance as AddressDialog).start(address);
    dialog.result.then(
      () => this.saved('auth.address.saved'),
      () => undefined,
    );
  }

  protected makeDefault(address: Address): void {
    this.run(this.api.setDefaultAddress(address.id), 'auth.address.saved');
  }

  protected async delete(address: Address): Promise<void> {
    const sure = await this.dialogs.confirm({
      title: 'auth.address.deleteTitle',
      message: 'auth.address.deleteText',
      params: { name: address.label },
      confirmLabel: 'auth.address.delete',
      destructive: true,
    });
    if (sure) {
      this.run(this.api.deleteAddress(address.id), 'auth.address.deleted');
    }
  }

  private run(work: Observable<unknown>, done: string): void {
    work.subscribe({
      next: () => this.saved(done),
      error: () => {
        this.toasts.show('auth.accountFailure.unknown', { kind: 'danger' });
        this.list.reload();
      },
    });
  }

  private saved(message: string): void {
    this.toasts.show(message);
    this.list.reload();
    // The button that was used may be gone once the list is drawn again.
    this.host.nativeElement.ownerDocument.getElementById('main')?.focus({ preventScroll: true });
  }
}
