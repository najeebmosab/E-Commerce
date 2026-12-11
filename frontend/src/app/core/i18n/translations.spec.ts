import galleryAr from '../../../../dev-assets/i18n/gallery/ar.json';
import galleryEn from '../../../../dev-assets/i18n/gallery/en.json';
import galleryHe from '../../../../dev-assets/i18n/gallery/he.json';
import adminAr from '../../../../public/i18n/admin/ar.json';
import adminEn from '../../../../public/i18n/admin/en.json';
import adminHe from '../../../../public/i18n/admin/he.json';
import authAr from '../../../../public/i18n/auth/ar.json';
import authEn from '../../../../public/i18n/auth/en.json';
import authHe from '../../../../public/i18n/auth/he.json';
import commonAr from '../../../../public/i18n/common/ar.json';
import commonEn from '../../../../public/i18n/common/en.json';
import commonHe from '../../../../public/i18n/common/he.json';
import storefrontAr from '../../../../public/i18n/storefront/ar.json';
import storefrontEn from '../../../../public/i18n/storefront/en.json';
import storefrontHe from '../../../../public/i18n/storefront/he.json';
import { TRANSLATION_FEATURES } from './translation-loader';

const FILES: Record<string, object[]> = {
  common: [commonEn, commonAr, commonHe],
  storefront: [storefrontEn, storefrontAr, storefrontHe],
  admin: [adminEn, adminAr, adminHe],
  auth: [authEn, authAr, authHe],
  gallery: [galleryEn, galleryAr, galleryHe],
};

/** Every text with its full key, and the placeholders it expects. */
function texts(node: object, prefix = ''): [string, string][] {
  return Object.entries(node).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[prefix + key, value] as [string, string]]
      : texts(value as object, `${prefix}${key}.`),
  );
}
const keys = (node: object) =>
  texts(node)
    .map(([key]) => key)
    .sort();
const placeholders = (node: object) =>
  texts(node)
    .map(([key, value]) => `${key}: ${(value.match(/{{\s*\w+\s*}}/g) ?? []).sort().join(' ')}`)
    .sort();

describe('translations', () => {
  it('has a table here for every feature the application loads', () => {
    expect(Object.keys(FILES)).toEqual(expect.arrayContaining([...TRANSLATION_FEATURES]));
  });

  it.each(Object.entries(FILES))(
    '%s has the same keys in all three languages',
    (_, [en, ar, he]) => {
      expect(keys(ar)).toEqual(keys(en));
      expect(keys(he)).toEqual(keys(en));
    },
  );

  it.each(Object.entries(FILES))(
    '%s asks for the same values in every language',
    (_, [en, ar, he]) => {
      expect(placeholders(ar)).toEqual(placeholders(en));
      expect(placeholders(he)).toEqual(placeholders(en));
    },
  );

  it.each(Object.entries(FILES))('%s has no empty text', (_, files) => {
    for (const file of files) {
      expect(texts(file).filter(([, value]) => !value.trim())).toEqual([]);
    }
  });
});
