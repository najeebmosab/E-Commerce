import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogApi } from '../../../core/catalog/catalog.api';
import { Category, localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { ToastService } from '../../../core/notifications/toast.service';
import { ProductStage } from '../../../shared/ui/display/product-stage';
import { SearchBox } from '../../../shared/ui/display/search-box';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { DialogService } from '../../../shared/ui/overlays/dialog.service';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminCategory } from './admin-catalog.models';
import { CATEGORY_TITLE_ID, CategoryDialog } from './category-dialog';
import { failureKey } from './server-errors';

interface Row {
  category: AdminCategory;
  name: string;
  image: string | null;
  children: Row[];
}

/** PG-A03: the two-level tree of categories. */
@Component({
  selector: 'app-admin-categories-page',
  imports: [NgTemplateOutlet, TranslatePipe, ProductStage, SearchBox, ResourceState],
  templateUrl: './categories.page.html',
  styleUrl: './categories.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoriesPage {
  private readonly api = inject(AdminCatalogApi);
  private readonly dialogs = inject(DialogService);
  private readonly toasts = inject(ToastService);
  private readonly language = inject(LanguageService);
  private readonly catalog = inject(CatalogApi);

  protected readonly categories = rxResource({ stream: () => this.api.categories() });
  // The pictures come from the public tree. The page works without them.
  private readonly pictures = rxResource({ stream: () => this.catalog.categories() });
  protected readonly search = signal('');

  private readonly all = computed(() =>
    this.categories.hasValue() ? this.categories.value() : [],
  );

  protected readonly rows = computed<Row[]>(() => {
    const images = new Map<number, string | null>();
    const collect = (list: Category[]) =>
      list.forEach((c) => {
        images.set(c.id, c.imageUrl);
        collect(c.children);
      });
    collect(this.pictures.hasValue() ? this.pictures.value() : []);

    const language = this.language.current().code;
    const wanted = this.search().trim().toLocaleLowerCase();
    const row = (category: AdminCategory): Row => ({
      category,
      name: localized(category.name, language),
      image: images.get(category.id) ?? null,
      children: this.all()
        .filter((c) => c.parentId === category.id)
        .map(row),
    });
    const matches = (r: Row): boolean =>
      !wanted ||
      Object.values(r.category.name).some((n) => n?.toLocaleLowerCase().includes(wanted)) ||
      r.children.some(matches);
    return this.all()
      .filter((c) => c.parentId === null)
      .map(row)
      .filter(matches);
  });

  protected edit(category: AdminCategory | null): void {
    const dialog = this.dialogs.open(CategoryDialog, { titleId: CATEGORY_TITLE_ID });
    (dialog.componentInstance as CategoryDialog).start(category, this.all());
    dialog.result.then(
      () => {
        this.toasts.show('admin.categories.saved');
        this.reload();
      },
      () => undefined,
    );
  }

  protected async remove(row: Row): Promise<void> {
    const { category } = row;
    const params = {
      name: row.name,
      products: category.productCount,
      subcategories: category.childCount,
    };
    if (category.productCount > 0 || category.childCount > 0) {
      await this.dialogs.confirm({
        title: 'admin.categories.blockedTitle',
        message: 'admin.categories.blocked',
        params,
        confirmLabel: 'admin.understood',
        acknowledge: true,
      });
      return;
    }
    const agreed = await this.dialogs.confirm({
      title: 'admin.categories.deleteTitle',
      message: 'admin.categories.deleteMessage',
      params,
      confirmLabel: 'admin.delete',
      destructive: true,
    });
    if (!agreed) {
      return;
    }
    this.api.deleteCategory(category.id).subscribe({
      next: () => {
        this.toasts.show('admin.categories.deleted');
        this.reload();
      },
      error: (error: unknown) => {
        this.toasts.show(failureKey(error), { kind: 'danger' });
        this.reload();
      },
    });
  }

  protected reload(): void {
    this.categories.reload();
    this.pictures.reload();
  }
}
