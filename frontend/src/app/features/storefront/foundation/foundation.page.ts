import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  TemplateRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgbModal, NgbModalModule } from '@ng-bootstrap/ng-bootstrap/modal';
import { TranslatePipe } from '@ngx-translate/core';
import { ApiStatus, HealthService } from '../../../core/api/health.service';
import { FormatService } from '../../../core/i18n/format.service';

/** Temporary development screen: shows that each part of the foundation works. */
@Component({
  selector: 'app-foundation-page',
  imports: [NgbModalModule, TranslatePipe],
  templateUrl: './foundation.page.html',
  styleUrl: './foundation.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FoundationPage {
  private readonly health = inject(HealthService);
  private readonly modal = inject(NgbModal);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly format = inject(FormatService);

  protected readonly status = signal<ApiStatus | 'checking'>('checking');
  protected readonly sampleDate = new Date('2026-12-11T09:00:00Z');
  protected readonly colours = [
    'bg',
    'surface-2',
    'ink',
    'muted',
    'brand',
    'brand-soft',
    'ok-soft',
    'warn-soft',
    'danger-soft',
  ];
  protected readonly cards = [
    { stage: 'stage-sun', icon: 'bi-lamp', key: 'lamp', price: 249 },
    { stage: 'stage-sky', icon: 'bi-headphones', key: 'headphones', price: 429.9 },
    { stage: 'stage-sage', icon: 'bi-cup-hot', key: 'mug', price: 59 },
    { stage: 'stage-rose', icon: 'bi-bag', key: 'bag', price: 1234 },
  ];

  constructor() {
    this.checkApi();
  }

  protected checkApi(): void {
    this.status.set('checking');
    this.health
      .check()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((status) => this.status.set(status));
  }

  protected openDialog(content: TemplateRef<unknown>): void {
    this.modal.open(content, { centered: true, ariaLabelledBy: 'dialog-title' });
  }
}
