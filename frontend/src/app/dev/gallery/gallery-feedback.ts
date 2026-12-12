import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService } from '../../core/i18n/language.service';
import { ToastService } from '../../core/notifications/toast.service';
import { FilterChips, FilterChoice } from '../../shared/ui/display/filter-chips';
import { EmptyState } from '../../shared/ui/feedback/empty-state';
import { ErrorState } from '../../shared/ui/feedback/error-state';
import { Loading } from '../../shared/ui/feedback/loading';
import { Notice, Tone } from '../../shared/ui/feedback/notice';
import { ResourceState } from '../../shared/ui/feedback/resource-state';
import { ResultScreen } from '../../shared/ui/feedback/result-screen';
import { Skeleton, SkeletonKind } from '../../shared/ui/feedback/skeleton';
import { TextsUnavailable } from '../../shared/ui/feedback/texts-unavailable';

@Component({
  selector: 'app-gallery-feedback',
  imports: [
    TranslatePipe,
    FilterChips,
    EmptyState,
    ErrorState,
    Loading,
    Notice,
    ResourceState,
    ResultScreen,
    Skeleton,
    TextsUnavailable,
  ],
  template: `
    <section aria-labelledby="g-feedback">
      <h2 id="g-feedback">{{ 'gallery.section.feedback' | translate }}</h2>
      <div class="columns">
        <div>
          @for (tone of tones; track tone) {
            <app-notice [kind]="tone">{{ 'gallery.notice.' + tone | translate }}</app-notice>
          }
          <app-notice kind="warn" heading="gallery.notice.heading">
            {{ 'gallery.notice.warn' | translate }}
          </app-notice>
        </div>
        <div>
          <div class="row">
            <button type="button" class="btn btn-outline-secondary" (click)="toast('ok')">
              {{ 'gallery.toast.ok' | translate }}
            </button>
            <button type="button" class="btn btn-outline-secondary" (click)="toast('info')">
              {{ 'gallery.toast.info' | translate }}
            </button>
            <button
              type="button"
              class="btn btn-outline-secondary"
              data-testid="toast-error"
              (click)="toast('danger')"
            >
              {{ 'gallery.toast.danger' | translate }}
            </button>
            <button type="button" class="btn btn-outline-secondary" (click)="undo()">
              {{ 'gallery.toast.undo' | translate }}
            </button>
          </div>
          <app-loading />
        </div>
      </div>

      <div class="columns">
        <app-empty-state heading="gallery.state.emptyHeading" text="gallery.state.emptyText" />
        <app-error-state reference="00-4bf92f35-sample" />
      </div>

      <app-filter-chips label="gallery.state.choose" [choices]="states" [(selected)]="state" />
      <app-resource-state
        data-testid="resource-demo"
        [loading]="state() === 'loading'"
        [failed]="state() === 'error'"
        [empty]="state() === 'empty'"
        (retry)="state.set('content')"
      >
        <p class="mt-3">{{ 'gallery.state.loaded' | translate }}</p>
      </app-resource-state>

      <!-- What the application shows when no translation file can be loaded. -->
      <app-texts-unavailable [language]="language.current().code" />

      <div class="columns">
        @for (kind of skeletons; track kind) {
          <app-skeleton [kind]="kind" />
        }
      </div>

      <div class="columns">
        <app-result-screen
          kind="ok"
          heading="gallery.result.okHeading"
          text="gallery.result.okText"
          [takeFocus]="false"
        />
        <app-result-screen
          kind="danger"
          heading="gallery.result.failHeading"
          text="gallery.result.failText"
          [takeFocus]="false"
        >
          <button type="button" class="btn btn-primary">
            {{ 'gallery.result.again' | translate }}
          </button>
        </app-result-screen>
      </div>
    </section>
  `,
  styleUrl: './gallery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryFeedback {
  private readonly toasts = inject(ToastService);
  protected readonly language = inject(LanguageService);

  protected readonly tones: readonly Tone[] = ['info', 'ok', 'warn', 'danger'];
  protected readonly skeletons: readonly SkeletonKind[] = [
    'grid',
    'list',
    'detail',
    'form',
    'dashboard',
  ];
  protected readonly states: readonly FilterChoice[] = ['content', 'loading', 'error', 'empty'].map(
    (value) => ({ value, label: `gallery.state.${value}` }),
  );
  protected readonly state = signal('content');

  protected toast(kind: 'ok' | 'info' | 'danger'): void {
    const message = { ok: 'saved', info: 'news', danger: 'failed' }[kind];
    this.toasts.show(`gallery.toast.${message}`, {
      kind,
      reference: kind === 'danger' ? '00-4bf92f35-sample' : null,
    });
  }

  protected undo(): void {
    this.toasts.show('gallery.toast.removed', {
      action: { label: 'gallery.toast.undoAction', run: () => undefined },
    });
  }
}
