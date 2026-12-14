import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
  output,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { DESKTOP, mediaQuery } from '../../../core/media-query';
import { ResourceState } from '../feedback/resource-state';

export interface DataColumn {
  key: string;
  /** Translation key of the column heading. */
  label: string;
  /** Where the cell goes on a phone card. */
  area: 'media' | 'title' | 'value' | 'chip' | 'meta' | 'actions' | 'toolbar';
}

/** The content of one column: `<ng-template appDataCell="price" let-row>`. */
@Directive({ selector: 'ng-template[appDataCell]' })
export class DataCell {
  readonly appDataCell = input.required<string>();
  readonly template = inject<TemplateRef<{ $implicit: unknown }>>(TemplateRef);
}

/**
 * Rows of records: a table from 64em, stacked cards with labelled values below. Only one of the two
 * is in the page, so screen readers never meet every record twice.
 */
@Component({
  selector: 'app-data-list',
  imports: [NgTemplateOutlet, TranslatePipe, ResourceState],
  template: `
    <app-resource-state
      skeleton="list"
      [loading]="loading()"
      [failed]="failed()"
      [empty]="!rows().length"
      [emptyHeading]="emptyHeading()"
      (retry)="retry.emit()"
    >
      @if (asTable()) {
        <table [attr.aria-label]="label() | translate">
          <thead>
            <tr>
              @for (column of columns(); track column.key) {
                <th scope="col" [class]="column.area">
                  <span
                    [class.visually-hidden]="
                      column.area === 'media' ||
                      column.area === 'actions' ||
                      column.area === 'toolbar'
                    "
                    >{{ column.label | translate }}</span
                  >
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track trackBy()(row)) {
              <tr>
                @for (column of columns(); track column.key) {
                  <td [class]="column.area">
                    <ng-container
                      *ngTemplateOutlet="templates().get(column.key)!; context: { $implicit: row }"
                    />
                  </td>
                }
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <ul [attr.aria-label]="label() | translate">
          @for (row of rows(); track trackBy()(row)) {
            <li>
              @for (column of columns(); track column.key) {
                <div [class]="column.area">
                  @if (column.area === 'meta') {
                    <span class="name">{{ column.label | translate }}:</span>
                  } @else if (column.area === 'value' || column.area === 'chip') {
                    <span class="visually-hidden">{{ column.label | translate }}: </span>
                  }
                  <ng-container
                    *ngTemplateOutlet="templates().get(column.key)!; context: { $implicit: row }"
                  />
                </div>
              }
            </li>
          }
        </ul>
      }
    </app-resource-state>
  `,
  styleUrl: './data-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DataList<T> {
  readonly columns = input.required<readonly DataColumn[]>();
  readonly rows = input.required<readonly T[]>();
  readonly trackBy = input.required<(row: T) => string | number>();
  /** Translation keys. */
  readonly label = input.required<string>();
  readonly emptyHeading = input('common.ui.empty.title');
  readonly loading = input(false);
  readonly failed = input(false);
  readonly retry = output<void>();

  protected readonly asTable = mediaQuery(DESKTOP);
  private readonly cells = contentChildren(DataCell);
  protected readonly templates = computed(
    () => new Map(this.cells().map((cell) => [cell.appDataCell(), cell.template])),
  );
}
