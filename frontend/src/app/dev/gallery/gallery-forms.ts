import { ChangeDetectionStrategy, Component, inject, viewChild } from '@angular/core';
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ToastService } from '../../core/notifications/toast.service';
import { FormField, SelectOption } from '../../shared/ui/form-field';
import { Checkbox } from '../../shared/ui/forms/checkbox';
import { ErrorSummary, SummaryField } from '../../shared/ui/forms/error-summary';
import { QuantityStepper } from '../../shared/ui/forms/quantity-stepper';
import { RadioCard, RadioCards } from '../../shared/ui/forms/radio-cards';
import { ToggleSwitch } from '../../shared/ui/forms/toggle-switch';

const text = (...validators: ValidatorFn[]) =>
  new FormControl('', { nonNullable: true, validators });

@Component({
  selector: 'app-gallery-forms',
  imports: [
    ReactiveFormsModule,
    TranslatePipe,
    FormField,
    Checkbox,
    ErrorSummary,
    QuantityStepper,
    RadioCards,
    ToggleSwitch,
  ],
  template: `
    <section aria-labelledby="g-forms">
      <h2 id="g-forms">{{ 'gallery.section.forms' | translate }}</h2>
      <form [formGroup]="form" (ngSubmit)="submit()" novalidate data-testid="sample-form">
        <app-error-summary [form]="form" [fields]="summary" />
        <div class="columns">
          <div>
            <app-form-field name="name" label="gallery.form.name" [control]="form.controls.name" />
            <app-form-field
              name="email"
              type="email"
              label="gallery.form.email"
              [control]="form.controls.email"
            />
            <app-form-field
              name="password"
              type="password"
              label="gallery.form.password"
              autocomplete="new-password"
              [control]="form.controls.password"
            />
            <app-form-field
              name="phone"
              type="tel"
              label="gallery.form.phone"
              [optional]="true"
              [control]="form.controls.phone"
            />
            <app-form-field
              name="stock"
              type="number"
              label="gallery.form.quantity"
              [optional]="true"
              [control]="form.controls.stock"
            />
          </div>
          <div>
            <app-form-field
              name="date"
              type="date"
              label="gallery.form.date"
              [optional]="true"
              [control]="form.controls.date"
            />
            <app-form-field
              name="city"
              type="select"
              label="gallery.form.city"
              [options]="cities"
              [control]="form.controls.city"
            />
            <app-form-field
              name="notes"
              type="textarea"
              label="gallery.form.notes"
              hint="gallery.form.notesHint"
              [optional]="true"
              [rows]="3"
              [control]="form.controls.notes"
            />
            <app-form-field
              name="locked"
              label="gallery.form.locked"
              [optional]="true"
              [control]="form.controls.locked"
            />
          </div>
          <div>
            <app-radio-cards
              name="delivery"
              label="gallery.form.delivery"
              [options]="delivery"
              [control]="form.controls.delivery"
            />
            <app-quantity-stepper formControlName="count" [max]="10" />
            <app-toggle-switch
              name="news"
              label="gallery.form.news"
              note="gallery.form.newsNote"
              [control]="form.controls.news"
            />
            <app-checkbox name="terms" label="gallery.form.terms" [control]="form.controls.terms" />
          </div>
        </div>
        <button type="submit" class="btn btn-primary">
          {{ 'gallery.form.submit' | translate }}
        </button>
      </form>
    </section>
  `,
  styleUrl: './gallery.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryForms {
  private readonly toasts = inject(ToastService);
  private readonly errors = viewChild.required(ErrorSummary);

  protected readonly form = new FormGroup({
    name: text(Validators.required),
    email: text(Validators.required, Validators.email),
    password: text(Validators.required),
    phone: text(),
    stock: text(),
    date: text(),
    city: text(Validators.required),
    notes: text(),
    locked: new FormControl({ value: 'TS-1042', disabled: true }, { nonNullable: true }),
    delivery: text(Validators.required),
    count: new FormControl(1, { nonNullable: true }),
    news: new FormControl(true, { nonNullable: true }),
    terms: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
  });

  protected readonly cities: readonly SelectOption[] = [
    { value: '', label: 'gallery.form.cityNone' },
    { value: 'haifa', label: 'gallery.form.cityHaifa' },
    { value: 'nazareth', label: 'gallery.form.cityNazareth' },
  ];
  protected readonly delivery: readonly RadioCard[] = [
    {
      value: 'courier',
      title: 'gallery.form.courier',
      note: 'gallery.form.courierNote',
      icon: 'bi-truck',
    },
    {
      value: 'pickup',
      title: 'gallery.form.pickup',
      note: 'gallery.form.pickupNote',
      icon: 'bi-shop',
    },
  ];
  protected readonly summary: readonly SummaryField[] = [
    { name: 'name', label: 'gallery.form.name' },
    { name: 'email', label: 'gallery.form.email' },
    { name: 'password', label: 'gallery.form.password' },
    { name: 'city', label: 'gallery.form.city' },
    { name: 'delivery', label: 'gallery.form.delivery', target: 'delivery-courier' },
    { name: 'terms', label: 'gallery.form.terms' },
  ];

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errors().focus();
      return;
    }
    this.toasts.show('gallery.form.valid');
  }
}
