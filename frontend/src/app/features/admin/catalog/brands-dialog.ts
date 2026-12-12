import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { ToastService } from '../../../core/notifications/toast.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { FormField } from '../../../shared/ui/form-field';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminBrand } from './admin-catalog.models';
import { applyCatalogError, failureKey } from './server-errors';

export const BRANDS_TITLE_ID = 'brands-dialog-title';

/** Adds, renames and deletes brands. One form serves both adding and renaming. */
@Component({
  selector: 'app-brands-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, FormField, Notice, ResourceState],
  template: `
    <app-sheet-frame title="admin.brands.title" [titleId]="titleId" (closed)="modal.dismiss()">
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-form-field
          name="brand-name"
          label="admin.brands.name"
          [control]="form.controls.name"
        />
        <div class="d-flex flex-wrap gap-2 mb-3">
          <button type="submit" class="btn btn-primary" [disabled]="pending()">
            {{ (renaming() ? 'admin.save' : 'admin.brands.add') | translate }}
          </button>
          @if (renaming()) {
            <button type="button" class="btn btn-outline-secondary" (click)="clear()">
              {{ 'common.cancel' | translate }}
            </button>
          }
        </div>
      </form>
      <app-resource-state
        skeleton="list"
        [loading]="brands.status() === 'loading'"
        [failed]="!!brands.error()"
        [empty]="brands.hasValue() && !brands.value().length"
        emptyHeading="admin.brands.empty"
        (retry)="brands.reload()"
      >
        <ul>
          @for (brand of brands.hasValue() ? brands.value() : []; track brand.id) {
            <li>
              <span class="words">
                <b
                  ><bdi>{{ brand.name }}</bdi></b
                >
                <small>{{
                  'admin.brands.products' | translate: { count: brand.productCount }
                }}</small>
              </span>
              <button
                type="button"
                class="icon-btn"
                [attr.aria-label]="'admin.brands.rename' | translate: { name: brand.name }"
                (click)="rename(brand)"
              >
                <i class="bi bi-pencil" aria-hidden="true"></i>
              </button>
              <button
                type="button"
                class="icon-btn"
                [attr.aria-label]="'admin.deleteNamed' | translate: { name: brand.name }"
                (click)="remove(brand)"
              >
                <i class="bi bi-trash" aria-hidden="true"></i>
              </button>
            </li>
          }
        </ul>
      </app-resource-state>
    </app-sheet-frame>
  `,
  styles: `
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding-block: var(--space-2);
      border-top: 1px solid var(--line);
    }
    .words {
      flex: 1;
      min-width: 0;
      overflow-wrap: anywhere;
    }
    b {
      display: block;
      font-weight: var(--fw-semibold);
    }
    small {
      color: var(--muted);
      font-size: var(--fs-s);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandsDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AdminCatalogApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly titleId = BRANDS_TITLE_ID;
  protected readonly brands = rxResource({ stream: () => this.api.brands() });
  protected readonly renaming = signal<AdminBrand | null>(null);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    name: new FormControl('', {
      nonNullable: true,
      validators: [
        (control) => ((control.value as string).trim() ? null : { required: true }),
        Validators.maxLength(100),
      ],
    }),
  });

  protected rename(brand: AdminBrand): void {
    this.renaming.set(brand);
    this.failure.set(null);
    this.form.reset({ name: brand.name });
    this.host.nativeElement.querySelector<HTMLInputElement>('#brand-name')?.focus();
  }

  protected clear(): void {
    this.renaming.set(null);
    this.failure.set(null);
    this.form.reset();
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    const brand = this.renaming();
    const name = this.form.getRawValue().name.trim();
    const request: Observable<AdminBrand> = brand
      ? this.api.renameBrand(brand, name)
      : this.api.addBrand(name);
    request.subscribe({
      next: () => {
        this.pending.set(false);
        this.clear();
        this.toasts.show('admin.brands.saved');
        this.brands.reload();
      },
      error: (error: unknown) => {
        this.pending.set(false);
        this.failure.set(
          applyCatalogError(this.form, error, {
            duplicate_name: { field: 'name', code: 'name_taken' },
          }),
        );
        // Someone else renamed it: show what is there now.
        this.brands.reload();
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }

  protected async remove(brand: AdminBrand): Promise<void> {
    const params = { name: brand.name, count: brand.productCount };
    if (brand.productCount > 0) {
      await this.dialogs.confirm({
        title: 'admin.brands.blockedTitle',
        message: 'admin.brands.blocked',
        params,
        confirmLabel: 'admin.understood',
        acknowledge: true,
      });
      return;
    }
    const agreed = await this.dialogs.confirm({
      title: 'admin.brands.deleteTitle',
      message: 'admin.brands.deleteMessage',
      params,
      confirmLabel: 'admin.delete',
      destructive: true,
    });
    if (!agreed) {
      return;
    }
    this.api.deleteBrand(brand.id).subscribe({
      next: () => {
        if (this.renaming()?.id === brand.id) {
          this.clear();
        }
        this.toasts.show('admin.brands.deleted');
        this.brands.reload();
      },
      error: (error: unknown) => {
        this.failure.set(failureKey(error));
        this.brands.reload();
      },
    });
  }
}
