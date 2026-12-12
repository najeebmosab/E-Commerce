import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { BRANDS_TITLE_ID, BrandsDialog } from './brands-dialog';

/** PG-A02: the products. */
@Component({
  selector: 'app-admin-products-page',
  imports: [RouterLink, TranslatePipe],
  template: `
    <div class="d-flex flex-wrap align-items-center justify-content-between gap-3">
      <h1 class="page-title mb-0">{{ 'admin.products.title' | translate }}</h1>
      <div class="d-flex flex-wrap gap-2">
        <button
          type="button"
          class="btn btn-outline-secondary"
          data-testid="open-brands"
          (click)="brands()"
        >
          {{ 'admin.brands.open' | translate }}
        </button>
        <a routerLink="new" class="btn btn-primary" data-testid="add-product">
          {{ 'admin.products.add' | translate }}
        </a>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductsPage {
  private readonly dialogs = inject(DialogService);

  protected brands(): void {
    this.dialogs.open(BrandsDialog, { titleId: BRANDS_TITLE_ID });
  }
}
