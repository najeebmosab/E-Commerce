import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiStatus, HealthService } from '../../core/api/health.service';
import { FormatService } from '../../core/i18n/format.service';
import { ChipTone, StatusChip } from '../../shared/ui/display/status-chip';
import { COLOURS } from './fixtures';

const TONES: Record<ApiStatus | 'checking', ChipTone> = {
  checking: 'neutral',
  healthy: 'ok',
  unhealthy: 'warn',
  unreachable: 'danger',
};

@Component({
  selector: 'app-gallery-basics',
  imports: [TranslatePipe, StatusChip],
  template: `
    <div class="panel tessel row">
      <strong>{{ 'gallery.api' | translate }}</strong>
      <app-status-chip
        data-testid="api-status"
        role="status"
        [attr.data-status]="status()"
        [tone]="tones[status()]"
        [label]="'gallery.status.' + status()"
      />
      <span>
        {{ 'gallery.date' | translate }}:
        <bdi data-testid="sample-date">{{ format.date(today) }}</bdi>
      </span>
    </div>

    <section aria-labelledby="g-tokens">
      <h2 id="g-tokens">{{ 'gallery.section.tokens' | translate }}</h2>
      <ul class="swatches">
        @for (colour of colours; track colour) {
          <li>
            <span [style.background]="'var(' + colour + ')'"></span>
            <code dir="ltr">{{ colour }}</code>
          </li>
        }
      </ul>
      <p class="display">{{ 'gallery.type.display' | translate }}</p>
      <p class="title">{{ 'gallery.type.title' | translate }}</p>
      <p>{{ 'gallery.type.body' | translate }}</p>
      <p class="small">{{ 'gallery.type.small' | translate }}</p>
    </section>

    <section aria-labelledby="g-buttons">
      <h2 id="g-buttons">{{ 'gallery.section.buttons' | translate }}</h2>
      <div class="row">
        <button type="button" class="btn btn-primary">
          {{ 'gallery.button.primary' | translate }}
        </button>
        <button type="button" class="btn btn-outline-secondary">
          {{ 'gallery.button.secondary' | translate }}
        </button>
        <button type="button" class="btn btn-danger">
          {{ 'gallery.button.danger' | translate }}
        </button>
        <button type="button" class="btn btn-outline-danger">
          {{ 'gallery.button.quietDanger' | translate }}
        </button>
        <button type="button" class="btn btn-link">{{ 'gallery.button.link' | translate }}</button>
        <button
          type="button"
          class="icon-btn"
          [attr.aria-label]="'gallery.button.icon' | translate"
        >
          <i class="bi bi-heart" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn btn-primary" disabled>
          {{ 'gallery.button.disabled' | translate }}
        </button>
      </div>
    </section>
  `,
  styleUrl: './gallery.scss',
  styles: `
    .swatches {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(8rem, 1fr));
      gap: var(--space-3);
      padding: 0;
      list-style: none;
    }
    .swatches span {
      display: block;
      height: 3rem;
      border: 1px solid var(--line);
      border-radius: var(--r-m);
    }
    .display {
      font-family: var(--f-display);
      font-size: clamp(2rem, 8vw, 3.5rem);
      font-weight: 800;
      line-height: var(--lh-snug);
    }
    .title {
      font-family: var(--f-display);
      font-size: var(--fs-xl);
      font-weight: var(--fw-bold);
    }
    .small {
      color: var(--muted);
      font-size: var(--fs-s);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryBasics {
  protected readonly format = inject(FormatService);
  protected readonly today = new Date();
  protected readonly colours = COLOURS;
  protected readonly tones = TONES;
  protected readonly status = signal<ApiStatus | 'checking'>('checking');

  constructor() {
    inject(HealthService)
      .check()
      .subscribe((status) => this.status.set(status));
  }
}
