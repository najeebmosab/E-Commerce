import { Component, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { testProviders } from '../../../../testing/providers';
import { FormField } from '../form-field';
import { Checkbox } from './checkbox';
import { ErrorSummary } from './error-summary';
import { QuantityStepper } from './quantity-stepper';
import { RadioCards } from './radio-cards';
import { ToggleSwitch } from './toggle-switch';

@Component({
  imports: [
    ReactiveFormsModule,
    FormField,
    Checkbox,
    ToggleSwitch,
    RadioCards,
    QuantityStepper,
    ErrorSummary,
  ],
  template: `
    <app-error-summary
      [form]="form"
      [fields]="[
        { name: 'name', label: 'f.name' },
        { name: 'terms', label: 'f.terms' },
        { name: 'payment', label: 'f.payment', target: 'payment-card' },
      ]"
    />
    <app-form-field name="name" label="f.name" [control]="form.controls.name" />
    <app-form-field
      name="city"
      label="f.city"
      type="select"
      [control]="form.controls.city"
      [options]="[
        { value: 'haifa', label: 'f.haifa' },
        { value: 'acre', label: 'f.acre' },
      ]"
    />
    <app-form-field
      name="note"
      label="f.note"
      type="textarea"
      hint="f.noteHint"
      [optional]="true"
      [control]="form.controls.note"
    />
    <app-form-field name="sku" label="f.sku" [ltr]="true" [control]="form.controls.sku" />
    <app-checkbox name="terms" label="f.terms" [control]="form.controls.terms" />
    <app-toggle-switch
      name="news"
      label="f.news"
      note="f.newsNote"
      [control]="form.controls.news"
    />
    <app-radio-cards
      name="payment"
      label="f.payment"
      [control]="form.controls.payment"
      [options]="[
        { value: 'card', title: 'f.card', note: 'f.cardNote' },
        { value: 'cash', title: 'f.cash' },
        { value: 'wire', title: 'f.wire', disabled: true },
      ]"
    />
    <app-quantity-stepper [formControl]="form.controls.quantity" [min]="1" [max]="3" />
  `,
})
class Host {
  readonly summary = viewChild.required(ErrorSummary);
  readonly form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: Validators.required }),
    city: new FormControl('haifa', { nonNullable: true }),
    note: new FormControl('', { nonNullable: true }),
    sku: new FormControl('', { nonNullable: true }),
    terms: new FormControl(false, { nonNullable: true, validators: Validators.requiredTrue }),
    news: new FormControl(false, { nonNullable: true }),
    payment: new FormControl('', { nonNullable: true, validators: Validators.required }),
    quantity: new FormControl(1, { nonNullable: true }),
  });
}

describe('form components', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;
  let page: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [...testProviders] });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    page = fixture.nativeElement as HTMLElement;
    document.body.append(page);
    await fixture.whenStable();
  });
  afterEach(() => page.remove());

  const get = <T extends HTMLElement>(selector: string) => page.querySelector<T>(selector)!;
  const label = (id: string) => get(`label[for=${id}]`).textContent!.trim();

  it('labels every field, and marks only the optional one', () => {
    expect(label('name')).toBe('f.name');
    expect(label('note')).toContain('common.field.optional');
    expect(get('#name').hasAttribute('required')).toBe(true);
    expect(get('#note').hasAttribute('required')).toBe(false);
    expect(get('#note').getAttribute('aria-describedby')).toBe('note-hint');
  });

  it('carries values both ways through a select and a textarea', async () => {
    const select = get<HTMLSelectElement>('select#city');
    expect(select.value).toBe('haifa');

    select.value = 'acre';
    select.dispatchEvent(new Event('change'));
    const area = get<HTMLTextAreaElement>('textarea#note');
    area.value = 'ring twice';
    area.dispatchEvent(new Event('input'));

    expect(host.form.controls.city.value).toBe('acre');
    expect(host.form.controls.note.value).toBe('ring twice');

    host.form.controls.note.setValue('leave at the door');
    await fixture.whenStable();
    expect(area.value).toBe('leave at the door');
  });

  it('keeps codes left to right and names in the reading direction', () => {
    expect(get('#sku').parentElement!.getAttribute('dir')).toBe('ltr');
    expect(get('#name').parentElement!.hasAttribute('dir')).toBe(false);
  });

  it('passes a disabled state to every kind of control', async () => {
    host.form.disable();
    await fixture.whenStable();

    for (const selector of ['#name', '#city', '#note', '#terms', '#news', '#payment-card']) {
      expect(get<HTMLInputElement>(selector).disabled, selector).toBe(true);
    }
    for (const button of page.querySelectorAll<HTMLButtonElement>('app-quantity-stepper button')) {
      expect(button.disabled).toBe(true);
    }
  });

  it('shows the error under a touched field and connects it to the control', async () => {
    expect(page.querySelector('app-field-error')).toBeNull();

    host.form.markAllAsTouched();
    await fixture.whenStable();

    expect(get('#name-error').textContent).toContain('common.field.required');
    expect(get('#name').getAttribute('aria-invalid')).toBe('true');
    expect(get('#name').getAttribute('aria-describedby')).toBe('name-error');
    expect(get('#terms').getAttribute('aria-describedby')).toBe('terms-error');
    expect(get('#payment-error').textContent).toContain('common.field.required');
  });

  it('lists every problem in the summary, takes focus and links to each field', async () => {
    expect(get('app-error-summary').textContent!.trim()).toBe('');

    host.form.markAllAsTouched();
    host.summary().focus();
    await fixture.whenStable();
    await new Promise((done) => setTimeout(done));

    const links = page.querySelectorAll<HTMLAnchorElement>('app-error-summary a');
    expect(links).toHaveLength(3);
    expect(document.activeElement).toBe(get('app-error-summary'));

    links[2].click();
    expect(document.activeElement).toBe(get('#payment-card'));
  });

  it('toggles the checkbox and the switch from their labels', async () => {
    get('label:has(#terms)').click();
    get('label:has(#news)').click();

    expect(host.form.controls.terms.value).toBe(true);
    expect(host.form.controls.news.value).toBe(true);
    expect(get('#news').getAttribute('role')).toBe('switch');
    expect(get('#news').getAttribute('aria-labelledby')).toBe('news-label');
    expect(get('#news').getAttribute('aria-describedby')).toBe('news-note');
  });

  it('chooses one radio card, and not a disabled one', async () => {
    expect(get('app-radio-cards legend').textContent!.trim()).toBe('f.payment');
    expect(get<HTMLInputElement>('#payment-wire').disabled).toBe(true);

    get('#payment-cash').click();

    expect(host.form.controls.payment.value).toBe('cash');
    expect(get<HTMLInputElement>('#payment-card').checked).toBe(false);
  });

  it('steps within its limits and reports each change', async () => {
    const down = get<HTMLButtonElement>('[data-step=down]');
    const up = get<HTMLButtonElement>('[data-step=up]');
    expect(get('app-quantity-stepper [role=group]').getAttribute('aria-label')).toBe(
      'common.ui.quantity',
    );
    expect(down.disabled).toBe(true);

    up.click();
    await fixture.whenStable();
    up.click();
    await fixture.whenStable();

    expect(host.form.controls.quantity.value).toBe(3);
    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(false);

    host.form.controls.quantity.setValue(2);
    await fixture.whenStable();
    expect(get('app-quantity-stepper output').textContent).toBe('2');
  });
});
