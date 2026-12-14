import { Injectable, inject } from '@angular/core';
import { LanguageService } from './language.service';

/** Locale formatting. Reading the language signal makes templates update when it changes. */
@Injectable({ providedIn: 'root' })
export class FormatService {
  private readonly language = inject(LanguageService);

  /** Prices look the same in every language (₪1,234.00). Show them inside <bdi dir="ltr">. */
  money(amount: number): string {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'ILS',
      currencyDisplay: 'narrowSymbol',
    }).format(amount);
  }

  number(value: number): string {
    return new Intl.NumberFormat('en-US').format(value);
  }

  /** Dates are shown in the store's time zone. */
  date(value: Date): string {
    return new Intl.DateTimeFormat(this.language.current().dateLocale, {
      dateStyle: 'long',
      timeZone: 'Asia/Jerusalem',
    }).format(value);
  }

  /** A moment, in the store's time zone. */
  dateTime(value: Date): string {
    return new Intl.DateTimeFormat(this.language.current().dateLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Jerusalem',
    }).format(value);
  }
}
