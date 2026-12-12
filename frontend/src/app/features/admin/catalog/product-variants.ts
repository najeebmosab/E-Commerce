import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { Price } from '../../../shared/ui/display/price';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminProduct, AdminVariant } from './admin-catalog.models';
import { OPTIONS_TITLE_ID, OptionsDialog } from './options-dialog';
import { VARIANT_TITLE_ID, VariantDialog } from './variant-dialog';

/** The options and variants of a product. */
@Component({
  selector: 'app-product-variants',
  imports: [TranslatePipe, Price, StatusChip],
  template: `
    <h2 id="variants-heading">{{ 'admin.variants.title' | translate }}</h2>
    @if (optionNames(); as names) {
      <p class="options">{{ 'admin.options.title' | translate }}: {{ names }}</p>
    }
    <div class="d-flex flex-wrap gap-2 mb-3">
      <button
        type="button"
        class="btn btn-outline-secondary"
        data-testid="edit-options"
        (click)="editOptions()"
      >
        {{ 'admin.options.title' | translate }}
      </button>
      @if (canAdd()) {
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="add-variant"
          (click)="edit(null)"
        >
          {{ 'admin.variants.add' | translate }}
        </button>
      }
    </div>
    <ul aria-labelledby="variants-heading">
      @for (row of rows(); track row.variant.id) {
        <li>
          <div class="words">
            <b>{{ row.label ?? ('admin.variants.single' | translate) }}</b>
            <span class="sku"
              ><bdi dir="ltr">{{ row.variant.sku }}</bdi></span
            >
            <span class="facts">
              <app-price [amount]="row.variant.price" />
              <span>{{ 'admin.variants.stock' | translate: { count: row.variant.stock } }}</span>
              @if (!row.variant.isActive) {
                <app-status-chip label="admin.variants.inactive" tone="warn" />
              }
            </span>
          </div>
          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="'admin.editNamed' | translate: { name: row.variant.sku }"
            (click)="edit(row.variant)"
          >
            <i class="bi bi-pencil" aria-hidden="true"></i>
          </button>
        </li>
      } @empty {
        <li class="none">{{ 'admin.variants.empty' | translate }}</li>
      }
    </ul>
  `,
  styles: `
    h2 {
      font-size: var(--fs-xl);
    }
    .options {
      color: var(--muted);
      overflow-wrap: anywhere;
    }
    ul {
      margin: 0 0 var(--space-5);
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      padding-block: var(--space-3);
      border-top: 1px solid var(--line);
    }
    .words {
      display: grid;
      flex: 1;
      gap: var(--space-1);
      min-width: 0;
      overflow-wrap: anywhere;
    }
    b {
      font-weight: var(--fw-semibold);
    }
    .sku,
    .none {
      color: var(--muted);
      font-size: var(--fs-s);
    }
    .facts {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--space-3);
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductVariants {
  readonly product = input.required<AdminProduct>();
  readonly changed = output<void>();

  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);

  protected readonly optionNames = computed(() => {
    const language = this.language.current().code;
    return this.product()
      .options.map((option) => localized(option.name, language))
      .join(', ');
  });

  protected readonly rows = computed(() => {
    const language = this.language.current().code;
    const names = new Map(
      this.product()
        .options.flatMap((option) => option.values)
        .map((value) => [value.id, localized(value.name, language)]),
    );
    return this.product().variants.map((variant) => ({
      variant,
      label: variant.optionValueIds.map((id) => names.get(id)).join(' / ') || null,
    }));
  });

  /** A product without options has exactly one variant. */
  protected readonly canAdd = computed(
    () => this.product().options.length > 0 || this.product().variants.length === 0,
  );

  protected editOptions(): void {
    const dialog = this.dialogs.open(OptionsDialog, { titleId: OPTIONS_TITLE_ID });
    (dialog.componentInstance as OptionsDialog).start(this.product());
    this.afterSaving(dialog.result, 'admin.options.saved');
  }

  protected edit(variant: AdminVariant | null): void {
    const dialog = this.dialogs.open(VariantDialog, { titleId: VARIANT_TITLE_ID });
    (dialog.componentInstance as VariantDialog).start(this.product(), variant);
    this.afterSaving(dialog.result, 'admin.variants.saved');
  }

  private afterSaving(result: Promise<unknown>, message: string): void {
    void result.then(
      () => {
        this.toasts.show(message);
        this.changed.emit();
      },
      // Closed without saving. Something may still have changed elsewhere, so read again.
      () => this.changed.emit(),
    );
  }
}
