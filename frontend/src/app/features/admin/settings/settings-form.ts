import { FormControl, FormGroup, Validators } from '@angular/forms';
import { StoreSettings } from './settings.models';

/** A decimal with at most two places, as the server accepts. */
const MONEY = /^\d+(\.\d{1,2})?$/;

const number = (value: string): number => Number(value.trim());

export function buildSettingsForm() {
  const text = (max: number) =>
    new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(max)] });
  const amount = (max: number, required = true) =>
    new FormControl('', {
      nonNullable: true,
      validators: [...(required ? [Validators.required] : []), Validators.min(0), Validators.max(max), Validators.pattern(MONEY)],
    });
  return new FormGroup({
    storeName: text(100),
    contactEmail: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(256), Validators.pattern(/^[^@\s]+@[^@\s]+\.[^@\s]+$/)],
    }),
    contactPhone: text(30),
    address: text(300),
    lowStockThreshold: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0), Validators.max(1_000_000), Validators.pattern(/^\d+$/)],
    }),
    deliveryFee: amount(100_000),
    freeDeliveryThreshold: amount(100_000_000, false),
    taxRate: amount(100),
    notifyOrderConfirmed: new FormControl(true, { nonNullable: true }),
    notifyOrderShipped: new FormControl(true, { nonNullable: true }),
    notifyOrderDelivered: new FormControl(true, { nonNullable: true }),
    notifyOrderCancelled: new FormControl(true, { nonNullable: true }),
  });
}

export type SettingsForm = ReturnType<typeof buildSettingsForm>;

export function fillSettingsForm(form: SettingsForm, settings: StoreSettings): void {
  form.reset({
    storeName: settings.storeName,
    contactEmail: settings.contactEmail,
    contactPhone: settings.contactPhone,
    address: settings.address,
    lowStockThreshold: String(settings.lowStockThreshold),
    deliveryFee: String(settings.deliveryFee),
    freeDeliveryThreshold: settings.freeDeliveryThreshold === null ? '' : String(settings.freeDeliveryThreshold),
    taxRate: String(settings.taxRate),
    notifyOrderConfirmed: settings.notifyOrderConfirmed,
    notifyOrderShipped: settings.notifyOrderShipped,
    notifyOrderDelivered: settings.notifyOrderDelivered,
    notifyOrderCancelled: settings.notifyOrderCancelled,
  });
}

/** The document to send: the edited values and the version they were edited from. */
export function settingsFrom(form: SettingsForm, rowVersion: string): StoreSettings {
  const v = form.getRawValue();
  return {
    storeName: v.storeName.trim(),
    contactEmail: v.contactEmail.trim(),
    contactPhone: v.contactPhone.trim(),
    address: v.address.trim(),
    lowStockThreshold: number(v.lowStockThreshold),
    deliveryFee: number(v.deliveryFee),
    freeDeliveryThreshold: v.freeDeliveryThreshold.trim() === '' ? null : number(v.freeDeliveryThreshold),
    taxRate: number(v.taxRate),
    notifyOrderConfirmed: v.notifyOrderConfirmed,
    notifyOrderShipped: v.notifyOrderShipped,
    notifyOrderDelivered: v.notifyOrderDelivered,
    notifyOrderCancelled: v.notifyOrderCancelled,
    rowVersion,
  };
}
