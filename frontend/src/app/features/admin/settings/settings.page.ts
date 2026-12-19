import { ChangeDetectionStrategy, Component, ElementRef, computed, effect, inject, signal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { map } from 'rxjs';
import { ApiError } from '../../../core/api/api-error';
import { ToastService } from '../../../core/notifications/toast.service';
import { Tabs, TabLink } from '../../../shared/ui/display/tabs';
import { Notice } from '../../../shared/ui/feedback/notice';
import { ResourceState } from '../../../shared/ui/feedback/resource-state';
import { FormField } from '../../../shared/ui/form-field';
import { ToggleSwitch } from '../../../shared/ui/forms/toggle-switch';
import { focusFirstInvalid } from '../../auth/auth-forms';
import { applyCatalogError } from '../catalog/server-errors';
import { ActivityLog } from './activity-log';
import { SettingsApi } from './settings.api';
import { buildSettingsForm, fillSettingsForm, settingsFrom } from './settings-form';
import { StoreSettings } from './settings.models';

/**
 * PG-A08: store settings, saved all together, and the read-only activity log. Nothing is saved while a
 * field is invalid. A change reaches new quotes and orders only: orders already placed keep their values.
 */
@Component({
  selector: 'app-admin-settings-page',
  imports: [ReactiveFormsModule, TranslatePipe, Tabs, Notice, ResourceState, FormField, ToggleSwitch, ActivityLog],
  templateUrl: './settings.page.html',
  styleUrl: './settings.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminSettingsPage {
  private readonly api = inject(SettingsApi);
  private readonly toasts = inject(ToastService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly section = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => (params.get('section') === 'activity' ? 'activity' : 'settings'))),
    { requireSync: true },
  );
  protected readonly tabs: readonly TabLink[] = [
    { label: 'admin.settings.tabSettings', link: '/admin/settings' },
    { label: 'admin.settings.tabActivity', link: '/admin/settings', queryParams: { section: 'activity' } },
  ];

  protected readonly form = buildSettingsForm();
  private version = '';
  // Only asked for while the settings section is shown: the activity log has nothing to do with them.
  protected readonly resource = rxResource({
    params: () => (this.section() === 'settings' ? {} : undefined),
    stream: () => this.api.get(),
  });
  protected readonly pending = signal(false);
  protected readonly failure = signal<string | null>(null);
  /** Someone else saved first: the screen shows what they saved when this is reloaded. */
  protected readonly conflict = signal(false);
  protected readonly loaded = computed(() => (this.resource.hasValue() ? this.resource.value() : null));

  constructor() {
    effect(() => {
      const settings = this.loaded();
      if (settings) {
        this.version = settings.rowVersion;
        fillSettingsForm(this.form, settings);
      }
    });
  }

  protected reload(): void {
    this.conflict.set(false);
    this.failure.set(null);
    this.resource.reload();
  }

  protected save(): void {
    if (this.pending()) {
      return;
    }
    this.failure.set(null);
    this.conflict.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      focusFirstInvalid(this.host.nativeElement);
      return;
    }
    this.pending.set(true);
    this.api.save(settingsFrom(this.form, this.version)).subscribe({
      next: (saved: StoreSettings) => {
        this.pending.set(false);
        this.version = saved.rowVersion;
        fillSettingsForm(this.form, saved);
        this.toasts.show('admin.settings.saved');
      },
      error: (error: unknown) => {
        this.pending.set(false);
        if (error instanceof ApiError && error.code === 'concurrency_conflict') {
          this.conflict.set(true);
          return;
        }
        this.failure.set(applyCatalogError(this.form, error));
        focusFirstInvalid(this.host.nativeElement);
      },
    });
  }
}
