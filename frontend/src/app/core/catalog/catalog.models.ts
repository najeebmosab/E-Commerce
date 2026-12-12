// The shapes of docs/api/openapi.yaml for what anyone may read.
import { LanguageCode } from '../i18n/languages';

/** A text in the three languages, as the administrator writes it. */
export type LocalizedText = Record<LanguageCode, string | null>;

export interface Category {
  id: number;
  slug: string;
  name: string;
  productCount: number;
  imageUrl: string | null;
  children: Category[];
}

/** The text in the wanted language, otherwise in English (BR-L10N-01). */
export function localized(text: LocalizedText, language: LanguageCode): string {
  return text[language] || text.en || '';
}
