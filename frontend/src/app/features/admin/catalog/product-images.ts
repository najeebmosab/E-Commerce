import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { smallPicture } from '../../../core/catalog/media';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { StatusChip } from '../../../shared/ui/display/status-chip';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminImage, AdminProduct } from './admin-catalog.models';
import { IMAGE_TITLE_ID, ImageDialog } from './image-dialog';
import { failureKey } from './server-errors';

const MAX_IMAGES = 8;

/** The pictures of a product. */
@Component({
  selector: 'app-product-images',
  imports: [TranslatePipe, StatusChip],
  template: `
    <h2 id="images-heading">{{ 'admin.images.title' | translate }}</h2>
    <div class="mb-3">
      @if (product().images.length < max) {
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="add-image"
          (click)="edit(null)"
        >
          {{ 'admin.images.add' | translate }}
        </button>
      } @else {
        <p class="note">{{ 'common.field.too_many_images' | translate }}</p>
      }
    </div>
    <ul aria-labelledby="images-heading">
      @for (row of rows(); track row.image.id) {
        <li>
          <img [src]="small(row.image.url)" [alt]="row.alt" width="96" height="96" loading="lazy" />
          <div class="words">
            <span
              ><bdi>{{ row.alt }}</bdi></span
            >
            @if (row.image.isPrimary) {
              <app-status-chip label="admin.images.primary" tone="brand" />
            }
          </div>
          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="'admin.editNamed' | translate: { name: row.alt }"
            (click)="edit(row.image)"
          >
            <i class="bi bi-pencil" aria-hidden="true"></i>
          </button>
          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="'admin.deleteNamed' | translate: { name: row.alt }"
            (click)="remove(row.image, row.alt)"
          >
            <i class="bi bi-trash" aria-hidden="true"></i>
          </button>
        </li>
      } @empty {
        <li class="note">{{ 'admin.images.empty' | translate }}</li>
      }
    </ul>
  `,
  styles: `
    h2 {
      font-size: var(--fs-xl);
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
    img {
      flex: none;
      width: 4.5rem;
      height: 4.5rem;
      border-radius: var(--r-m);
      object-fit: cover;
    }
    .words {
      display: grid;
      flex: 1;
      justify-items: start;
      gap: var(--space-1);
      min-width: 0;
      overflow-wrap: anywhere;
    }
    .note {
      color: var(--muted);
      font-size: var(--fs-s);
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductImages {
  protected readonly small = smallPicture;
  readonly product = input.required<AdminProduct>();
  readonly changed = output<void>();

  private readonly api = inject(AdminCatalogApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);

  protected readonly max = MAX_IMAGES;
  protected readonly rows = computed(() => {
    const language = this.language.current().code;
    return this.product().images.map((image) => ({
      image,
      alt: localized(image.alt, language),
    }));
  });

  protected edit(image: AdminImage | null): void {
    const dialog = this.dialogs.open(ImageDialog, { titleId: IMAGE_TITLE_ID });
    (dialog.componentInstance as ImageDialog).start(this.product(), image);
    void dialog.result.then(
      () => {
        this.toasts.show('admin.images.saved');
        this.changed.emit();
      },
      () => this.changed.emit(),
    );
  }

  protected async remove(image: AdminImage, name: string): Promise<void> {
    const agreed = await this.dialogs.confirm({
      title: 'admin.images.deleteTitle',
      message: 'admin.images.deleteMessage',
      params: { name },
      confirmLabel: 'admin.delete',
      destructive: true,
    });
    if (!agreed) {
      return;
    }
    this.api.deleteImage(this.product().id, image.id).subscribe({
      next: () => {
        this.toasts.show('admin.images.deleted');
        this.changed.emit();
      },
      error: (error: unknown) => {
        this.toasts.show(failureKey(error), { kind: 'danger' });
        this.changed.emit();
      },
    });
  }
}
