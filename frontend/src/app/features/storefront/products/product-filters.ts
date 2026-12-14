import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnChanges,
  OnInit,
  SimpleChanges,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormControl,
  FormGroup,
  FormRecord,
  ReactiveFormsModule,
  ValidatorFn,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { catchError, debounceTime, map, of, startWith, switchMap } from 'rxjs';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { Brand, Category, ProductQuery } from '../../../core/catalog/catalog.models';
import { Checkbox } from '../../../shared/ui/forms/checkbox';
import { FormField, SelectOption } from '../../../shared/ui/form-field';

export interface Filters {
  category: string;
  brandIds: number[];
  /** As typed. Empty for none. */
  minPrice: string;
  maxPrice: string;
  inStock: boolean;
}

export const NO_FILTERS: Filters = {
  category: '',
  brandIds: [],
  minPrice: '',
  maxPrice: '',
  inStock: false,
};

/** How many brands are listed before the rest are asked for. */
const FEW_BRANDS = 6;

const PRICE = /^\d{1,7}(\.\d{1,2})?$/;

/** A price from an address or a field, or nothing if it is not one. */
export const priceOf = (text: string): number | undefined =>
  PRICE.test(text) ? Number(text) : undefined;

export function toQuery(filters: Filters): ProductQuery {
  const minPrice = priceOf(filters.minPrice);
  const maxPrice = priceOf(filters.maxPrice);
  return {
    category: filters.category,
    brandId: filters.brandIds,
    minPrice,
    // The server refuses a range that ends before it starts.
    maxPrice:
      minPrice !== undefined && maxPrice !== undefined && maxPrice < minPrice
        ? undefined
        : maxPrice,
    inStock: filters.inStock,
  };
}

const price: ValidatorFn = (control) =>
  !control.value || PRICE.test(String(control.value)) ? null : { price: true };

/** Category, brand, price and availability, with the number of products they would leave. */
@Component({
  selector: 'app-product-filters',
  imports: [ReactiveFormsModule, TranslatePipe, FormField, Checkbox],
  template: `
    <form [formGroup]="form" (ngSubmit)="apply()" novalidate>
      <app-form-field
        name="filter-category"
        label="storefront.filters.category"
        type="select"
        [optional]="true"
        [markOptional]="false"
        [options]="categoryOptions()"
        [control]="form.controls.category"
      />
      <div class="prices">
        <app-form-field
          name="filter-min"
          label="storefront.filters.minPrice"
          type="number"
          [optional]="true"
          [markOptional]="false"
          [control]="form.controls.minPrice"
        />
        <app-form-field
          name="filter-max"
          label="storefront.filters.maxPrice"
          type="number"
          [optional]="true"
          [markOptional]="false"
          [control]="form.controls.maxPrice"
        />
      </div>
      @if (rangeWrong()) {
        <p class="invalid-feedback d-block" role="alert">
          {{ 'storefront.filters.range' | translate }}
        </p>
      }
      <app-checkbox
        name="filter-stock"
        label="storefront.filters.inStock"
        [control]="form.controls.inStock"
      />
      @if (brands().length) {
        <fieldset>
          <legend>{{ 'storefront.filters.brand' | translate }}</legend>
          <div id="filter-brands">
            @for (brand of shownBrands(); track brand.id) {
              <app-checkbox
                [name]="'filter-brand-' + brand.id"
                [label]="brand.name"
                [control]="form.controls.brands.controls[brand.id]"
              />
            }
          </div>
          @if (brands().length > fewBrands) {
            <button
              type="button"
              class="btn btn-link more"
              data-testid="more-brands"
              aria-controls="filter-brands"
              [attr.aria-expanded]="allBrands()"
              (click)="allBrands.set(!allBrands())"
            >
              @if (allBrands()) {
                {{ 'storefront.filters.fewerBrands' | translate }}
              } @else {
                {{ 'storefront.filters.allBrands' | translate: { count: brands().length } }}
              }
            </button>
          }
        </fieldset>
      }
      <div class="actions">
        <button type="button" class="btn btn-outline-secondary" (click)="applied.emit(none)">
          {{ 'storefront.filters.clear' | translate }}
        </button>
        <button type="submit" class="btn btn-primary" data-testid="apply-filters">
          @if (count() === null) {
            {{ 'storefront.filters.show' | translate }}
          } @else {
            {{ 'storefront.filters.showCount' | translate: { count: count() } }}
          }
        </button>
      </div>
    </form>
  `,
  styles: `
    fieldset {
      min-width: 0;
      margin: 0 0 var(--space-3);
      padding: 0;
      border: 0;
    }
    fieldset app-checkbox {
      margin-block-end: 0;
    }
    .more {
      min-height: var(--target);
      padding-inline: 0;
    }
    legend {
      float: none;
      margin: 0;
      font-size: var(--fs-base);
      font-weight: var(--fw-semibold);
    }
    .prices {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: var(--space-3);
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.625rem;

      > * {
        flex: 1 1 8rem;
      }
    }
  `,
  host: { class: 'd-block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductFilters implements OnInit, OnChanges {
  private readonly api = inject(CatalogApi);
  private readonly destroyed = inject(DestroyRef);

  readonly value = input.required<Filters>();
  readonly categories = input.required<readonly Category[]>();
  readonly brands = input.required<readonly Brand[]>();
  /** The search the filters narrow. */
  readonly q = input('');
  readonly applied = output<Filters>();

  protected readonly none = NO_FILTERS;
  protected readonly fewBrands = FEW_BRANDS;
  protected readonly allBrands = signal(false);
  protected readonly categoryOptions = computed<SelectOption[]>(() => [
    { value: '', label: 'storefront.filters.anyCategory' },
    ...this.categories().flatMap((main) => [
      { value: main.slug, label: main.name },
      ...main.children.map((sub) => ({ value: sub.slug, label: `— ${sub.name}` })),
    ]),
  ]);
  protected readonly count = signal<number | null>(null);
  protected readonly rangeWrong = signal(false);
  protected readonly form = new FormGroup({
    category: new FormControl('', { nonNullable: true }),
    brands: new FormRecord<FormControl<boolean>>({}),
    minPrice: new FormControl('', { nonNullable: true, validators: price }),
    maxPrice: new FormControl('', { nonNullable: true, validators: price }),
    inStock: new FormControl(false, { nonNullable: true }),
  });

  ngOnInit(): void {
    for (const brand of this.brands()) {
      this.form.controls.brands.addControl(
        String(brand.id),
        new FormControl(false, { nonNullable: true }),
      );
    }
    this.fill();
    this.form.valueChanges
      .pipe(
        startWith(null),
        debounceTime(250),
        switchMap(() => {
          this.rangeWrong.set(false);
          return this.api.products({ ...toQuery(this.read()), q: this.q(), pageSize: 1 }).pipe(
            map((page) => page.totalItems),
            catchError(() => of(null)),
          );
        }),
        takeUntilDestroyed(this.destroyed),
      )
      .subscribe((count) => this.count.set(count));
  }

  /** The address changed, for example because a tag was removed. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] && !changes['value'].firstChange) {
      this.fill();
    }
  }

  /** The first few, and any that is ticked: a choice is never hidden. */
  protected shownBrands(): readonly Brand[] {
    const ticked = this.form.controls.brands.value;
    return this.allBrands()
      ? this.brands()
      : this.brands().filter((brand, i) => i < FEW_BRANDS || ticked[String(brand.id)]);
  }

  private fill(): void {
    const value = this.value();
    this.rangeWrong.set(false);
    this.form.patchValue({
      category: value.category,
      brands: Object.fromEntries(
        this.brands().map((brand) => [String(brand.id), value.brandIds.includes(brand.id)]),
      ),
      minPrice: value.minPrice,
      maxPrice: value.maxPrice,
      inStock: value.inStock,
    });
  }

  protected apply(): void {
    this.form.markAllAsTouched();
    const filters = this.read();
    const [min, max] = [priceOf(filters.minPrice), priceOf(filters.maxPrice)];
    this.rangeWrong.set(min !== undefined && max !== undefined && max < min);
    if (this.form.valid && !this.rangeWrong()) {
      this.applied.emit(filters);
    }
  }

  private read(): Filters {
    const { brands, category, minPrice, maxPrice, inStock } = this.form.getRawValue();
    return {
      category,
      brandIds: Object.entries(brands)
        .filter(([, chosen]) => chosen)
        .map(([id]) => Number(id)),
      // A number field hands over a number although the control is a text.
      minPrice: String(minPrice ?? ''),
      maxPrice: String(maxPrice ?? ''),
      inStock,
    };
  }
}
