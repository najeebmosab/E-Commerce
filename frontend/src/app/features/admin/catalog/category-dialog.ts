import { ChangeDetectionStrategy, Component, ElementRef, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { NgbActiveModal } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { localized } from '../../../core/catalog/catalog.models';
import { LanguageService } from '../../../core/i18n/language.service';
import { Notice } from '../../../shared/ui/feedback/notice';
import { FormField, SelectOption } from '../../../shared/ui/form-field';
import { SheetFrame } from '../../../shared/ui/overlays/sheet-frame';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { AdminCatalogApi } from './admin-catalog.api';
import { AdminCategory } from './admin-catalog.models';
import {
  LocalizedFields,
  fromLocalizedText,
  localizedForm,
  toLocalizedText,
} from './localized-fields';
import { applyCatalogError } from './server-errors';

export const CATEGORY_TITLE_ID = 'category-dialog-title';

/** Adds a category or changes one. Closes with true once it is saved. */
@Component({
  selector: 'app-category-dialog',
  imports: [ReactiveFormsModule, TranslatePipe, SheetFrame, LocalizedFields, FormField, Notice],
  template: `
    <app-sheet-frame
      [title]="category() ? 'admin.categories.edit' : 'admin.categories.add'"
      [titleId]="titleId"
      (closed)="modal.dismiss()"
    >
      @if (failure(); as message) {
        <app-notice kind="danger">{{ message | translate }}</app-notice>
      }
      <form id="category-form" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <app-localized-fields
          prefix="category-name"
          label="admin.fields.name"
          [group]="form.controls.name"
        />
        <app-form-field
          name="category-parent"
          label="admin.categories.parent"
          type="select"
          [hint]="hasChildren() ? 'admin.categories.staysMain' : 'admin.categories.twoLevels'"
          [options]="parents()"
          [control]="form.controls.parentId"
        />
      </form>
      <button
        sheetActions
        type="button"
        class="btn btn-outline-secondary"
        (click)="modal.dismiss()"
      >
        {{ 'common.cancel' | translate }}
      </button>
      <button
        sheetActions
        type="submit"
        form="category-form"
        class="btn btn-primary"
        [disabled]="pending()"
      >
        {{ 'admin.save' | translate }}
      </button>
    </app-sheet-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryDialog {
  protected readonly modal = inject(NgbActiveModal);
  private readonly api = inject(AdminCatalogApi);
  private readonly language = inject(LanguageService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly titleId = CATEGORY_TITLE_ID;
  protected readonly category = signal<AdminCategory | null>(null);
  protected readonly parents = signal<SelectOption[]>([]);
  protected readonly hasChildren = signal(false);
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  protected readonly form = new FormGroup({
    name: localizedForm(100),
    parentId: new FormControl('', { nonNullable: true }),
  });

  /** Called by the page that opens the dialog. */
  start(category: AdminCategory | null, all: readonly AdminCategory[]): void {
    this.category.set(category);
    const language = this.language.current().code;
    this.parents.set([
      { value: '', label: 'admin.categories.topLevel' },
      ...all
        .filter((other) => other.parentId === null && other.id !== category?.id)
        .map((other) => ({ value: String(other.id), label: localized(other.name, language) })),
    ]);
    fromLocalizedText(this.form.controls.name, category?.name ?? null);
    this.form.controls.parentId.setValue(String(category?.parentId ?? ''));
    if (category && category.childCount > 0) {
      this.hasChildren.set(true);
      this.form.controls.parentId.disable();
    }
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
    const category = this.category();
    const { parentId } = this.form.getRawValue();
    this.api
      .saveCategory(category?.id ?? null, {
        name: toLocalizedText(this.form.controls.name),
        parentId: parentId ? Number(parentId) : null,
        rowVersion: category?.rowVersion,
      })
      .subscribe({
        next: () => this.modal.close(true),
        error: (error: unknown) => {
          this.pending.set(false);
          const message = applyCatalogError(this.form, error, {
            duplicate_name: { field: 'name.en', code: 'name_taken' },
          });
          this.failure.set(message);
          focusFirstInvalid(this.host.nativeElement);
        },
      });
  }
}
