import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

export type SkeletonKind = 'grid' | 'list' | 'detail' | 'form' | 'dashboard';

const times = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A grey outline of the layout that is loading. Only the words "Loading" are read out. */
@Component({
  selector: 'app-skeleton',
  imports: [TranslatePipe],
  template: `
    <span class="visually-hidden" role="status">{{ 'common.ui.loading' | translate }}</span>
    <div aria-hidden="true">
      @switch (kind()) {
        @case ('grid') {
          <div class="grid">
            @for (i of eight; track i) {
              <div class="card-bones">
                <span class="bone shot"></span>
                <span class="bone line"></span>
                <span class="bone line short"></span>
              </div>
            }
          </div>
        }
        @case ('list') {
          <div class="stack">
            @for (i of six; track i) {
              <div class="row-bones">
                <span class="bone thumb"></span>
                <div><span class="bone line"></span><span class="bone line short"></span></div>
              </div>
            }
          </div>
        }
        @case ('detail') {
          <div class="detail">
            <span class="bone hero"></span>
            <div class="stack">
              <span class="bone title"></span>
              <span class="bone line short"></span>
              <span class="bone line"></span>
              <span class="bone line"></span>
              <span class="bone button"></span>
            </div>
          </div>
        }
        @case ('form') {
          <div class="stack narrow">
            <span class="bone title"></span>
            @for (i of four; track i) {
              <div><span class="bone line short"></span><span class="bone input"></span></div>
            }
            <span class="bone button"></span>
          </div>
        }
        @case ('dashboard') {
          <div class="stack">
            <span class="bone banner"></span>
            <span class="bone hero wide"></span>
            @for (i of four; track i) {
              <div class="row-bones">
                <span class="bone thumb"></span>
                <div><span class="bone line"></span><span class="bone line short"></span></div>
              </div>
            }
          </div>
        }
      }
    </div>
  `,
  styleUrl: './skeleton.scss',
  host: { class: 'd-block', 'aria-busy': 'true', '[attr.data-kind]': 'kind()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {
  readonly kind = input<SkeletonKind>('list');

  protected readonly four = times(4);
  protected readonly six = times(6);
  protected readonly eight = times(8);
}
