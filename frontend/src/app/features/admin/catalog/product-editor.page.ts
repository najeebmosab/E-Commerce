import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Observable, forkJoin, of, switchMap } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { FormField, SelectOption } from '../../../shared/ui/form-field';
import { ErrorSummary, SummaryField } from '../../../shared/ui/forms/error-summary';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminBrand, AdminCategory, AdminProduct, ProductStatus } from './admin-catalog.models';
import {
  LocalizedFields,
  fromLocalizedText,
  localizedForm,
  toLocalizedText,
} from './localized-fields';
import { ProductImages } from './product-images';
import { ProductVariants } from './product-variants';
import { applyCatalogError } from './server-errors';

/** What a product may become from each status, besides staying as it is. */
const NEXT: Record<ProductStatus, readonly ProductStatus[]> = {
  Draft: ['Published', 'Archived'],
  Published: ['Draft', 'Archived'],
  Archived: ['Draft'],
};

/** PG-A02: one product. */
@Component({
  selector: 'app-product-editor-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    TranslatePipe,
    LocalizedFields,
    FormField,
    ErrorSummary,
    Notice,
    ResourceState,
    ProductVariants,
    ProductImages,
  ],
  templateUrl: './product-editor.page.html',
  styleUrl: './product-editor.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductEditorPage {
  private readonly api = inject(AdminCatalogApi);
  private readonly router = inject(Router);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);
  private readonly destroyed = inject(DestroyRef);

  private readonly id = Number(inject(ActivatedRoute).snapshot.paramMap.get('productId')) || null;
  protected readonly isNew = this.id === null;

  protected readonly product = signal<AdminProduct | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly conflict = signal(false);
  private readonly categories = signal<AdminCategory[]>([]);
  private readonly brands = signal<AdminBrand[]>([]);

  protected readonly form = new FormGroup({
    name: localizedForm(150),
    categoryId: new FormControl('', { nonNullable: true, validators: Validators.required }),
    brandId: new FormControl('', { nonNullable: true }),
    status: new FormControl<string>('Draft', { nonNullable: true }),
    description: localizedForm(4000, false),
  });

  protected readonly summary: SummaryField[] = [
    ...(['en', 'ar', 'he'] as const).map((language) => ({
      name: `name.${language}`,
      label: `admin.fields.name.${language}`,
      target: `product-name-${language}`,
    })),
    { name: 'categoryId', label: 'admin.editor.category', target: 'product-category' },
    { name: 'brandId', label: 'admin.editor.brand', target: 'product-brand' },
    ...(['en', 'ar', 'he'] as const).map((language) => ({
      name: `description.${language}`,
      label: `admin.fields.description.${language}`,
      target: `product-description-${language}`,
    })),
  ];

  protected readonly categoryOptions = computed<SelectOption[]>(() => {
    const language = this.language.current().code;
    const all = this.categories();
    const option = (category: AdminCategory, indent: string): SelectOption => ({
      value: String(category.id),
      label: indent + localized(category.name, language),
    });
    return [
      { value: '', label: 'admin.editor.chooseCategory' },
      ...all
        .filter((c) => c.parentId === null)
        .flatMap((main) => [
          option(main, ''),
          ...all.filter((c) => c.parentId === main.id).map((sub) => option(sub, '— ')),
        ]),
    ];
  });

  protected readonly brandOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'admin.editor.noBrand' },
    ...this.brands().map((brand) => ({ value: String(brand.id), label: brand.name })),
  ]);

  protected readonly statusOptions = computed<SelectOption[]>(() => {
    const current = this.product()?.status ?? 'Draft';
    return [current, ...NEXT[current]].map((status) => ({
      value: status,
      label: `admin.status.${status}`,
    }));
  });

  protected readonly heading = computed(() => {
    const product = this.product();
    return product ? localized(product.name, this.language.current().code) : null;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.conflict.set(false);
    this.failure.set(null);
    forkJoin({
      categories: this.api.categories(),
      brands: this.api.brands(),
      product: this.id === null ? of(null) : this.api.product(this.id),
    })
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe({
        next: ({ categories, brands, product }) => {
          this.categories.set(categories);
          this.brands.set(brands);
          if (product) {
            this.show(product);
          }
          this.loading.set(false);
        },
        error: () => {
          this.loading.set(false);
          this.failed.set(true);
        },
      });
  }

  /**
   * Reads the product again after its options, variants or pictures changed, keeping what is being
   * typed. If someone else has changed the fields of the form meanwhile, the old version is kept, so
   * that saving reports the conflict and does not overwrite their work.
   */
  protected refresh(): void {
    if (this.id === null) {
      return;
    }
    const fields = (p: AdminProduct) =>
      JSON.stringify([p.name, p.description, p.categoryId, p.brandId, p.status]);
    this.api
      .product(this.id)
      .pipe(takeUntilDestroyed(this.destroyed))
      .subscribe((latest) => {
        const shown = this.product();
        this.product.set(
          shown && fields(shown) !== fields(latest)
            ? { ...latest, rowVersion: shown.rowVersion }
            : latest,
        );
      });
  }

  protected async save(summary: ErrorSummary): Promise<void> {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.conflict.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      summary.focus();
      return;
    }
    const current = this.product();
    const values = this.form.getRawValue();
    const status = values.status as ProductStatus;
    if (status === 'Archived' && current?.status !== 'Archived' && !(await this.confirmArchive())) {
      return;
    }
    this.pending.set(true);
    this.api
      .saveProduct(this.id, {
        name: toLocalizedText(this.form.controls.name),
        description: toLocalizedText(this.form.controls.description),
        categoryId: Number(values.categoryId),
        brandId: values.brandId ? Number(values.brandId) : null,
        rowVersion: current?.rowVersion,
      })
      .pipe(
        switchMap((saved): Observable<AdminProduct> => {
          this.product.set(saved);
          return current && status !== saved.status
            ? this.api.setStatus(saved.id, status, saved.rowVersion)
            : of(saved);
        }),
        takeUntilDestroyed(this.destroyed),
      )
      .subscribe({
        next: (saved) => {
          this.pending.set(false);
          this.toasts.show('admin.editor.saved');
          if (this.isNew) {
            void this.router.navigate(['/admin/products', saved.id], { replaceUrl: true });
          } else {
            this.show(saved);
          }
        },
        error: (error: unknown) => {
          this.pending.set(false);
          this.conflict.set(error instanceof ApiError && error.code === 'concurrency_conflict');
          const message = applyCatalogError(this.form, error);
          this.failure.set(message);
          if (!message) {
            summary.focus();
          }
        },
      });
  }

  private show(product: AdminProduct): void {
    this.product.set(product);
    fromLocalizedText(this.form.controls.name, product.name);
    fromLocalizedText(this.form.controls.description, product.description);
    this.form.patchValue({
      categoryId: String(product.categoryId),
      brandId: String(product.brandId ?? ''),
      status: product.status,
    });
  }

  private confirmArchive(): Promise<boolean> {
    return this.dialogs.confirm({
      title: 'admin.editor.archiveTitle',
      message: 'admin.editor.archiveMessage',
      params: { name: this.form.controls.name.controls.en.value },
      confirmLabel: 'admin.editor.archive',
      destructive: true,
    });
  }
}
