import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LanguageCode } from '../../../core/i18n/languages';

/**
 * The only texts written in code: this is shown when the translation files cannot be loaded, so it
 * cannot take its words from them.
 */
const TEXTS: Record<LanguageCode, { message: string; retry: string }> = {
  en: {
    message: 'The page could not be loaded completely. Check your connection and try again.',
    retry: 'Try again',
  },
  ar: {
    message: 'تعذّر تحميل الصفحة كاملة. تحقّق من اتصالك ثم أعد المحاولة.',
    retry: 'أعد المحاولة',
  },
  he: {
    message: 'לא ניתן היה לטעון את הדף במלואו. בדקו את החיבור ונסו שוב.',
    retry: 'ניסיון חוזר',
  },
};

@Component({
  selector: 'app-texts-unavailable',
  template: `
    <div class="container py-5 text-center">
      <p role="alert">{{ text().message }}</p>
      <button type="button" class="btn btn-primary" (click)="retry.emit()">
        {{ text().retry }}
      </button>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextsUnavailable {
  readonly language = input.required<LanguageCode>();
  readonly retry = output<void>();

  protected readonly text = computed(() => TEXTS[this.language()]);
}
