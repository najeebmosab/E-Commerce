export type LanguageCode = 'en' | 'ar' | 'he';
export type Direction = 'ltr' | 'rtl';

export interface Language {
  code: LanguageCode;
  /** Shown in its own script, so it is not translated. */
  name: string;
  direction: Direction;
  /** Locale for dates. Western digits and the Gregorian calendar in every language. */
  dateLocale: string;
}

export const LANGUAGES: readonly Language[] = [
  { code: 'en', name: 'English', direction: 'ltr', dateLocale: 'en-GB' },
  { code: 'ar', name: 'العربية', direction: 'rtl', dateLocale: 'ar-u-ca-gregory-nu-latn' },
  { code: 'he', name: 'עברית', direction: 'rtl', dateLocale: 'he-IL-u-ca-gregory-nu-latn' },
];

export const FALLBACK_LANGUAGE: LanguageCode = 'en';

export function findLanguage(code: string | null): Language {
  return LANGUAGES.find((l) => l.code === code) ?? LANGUAGES[0];
}
