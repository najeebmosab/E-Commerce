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

export interface Brand {
  id: number;
  name: string;
}

export interface ProductImage {
  id: number;
  url: string;
  alt: string;
  width: number;
  height: number;
  optionValueId: number | null;
  isPrimary: boolean;
}

export interface ProductSummary {
  id: number;
  slug: string;
  name: string;
  brandName: string | null;
  priceFrom: number;
  hasPriceRange: boolean;
  inStock: boolean;
  defaultVariantId: number | null;
  image: ProductImage | null;
}

export interface ProductPage {
  items: ProductSummary[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export type ProductSort = 'newest' | 'price_asc' | 'price_desc' | 'name';

export interface ProductQuery {
  q?: string;
  category?: string;
  brandId?: number[];
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: ProductSort;
  page?: number;
  pageSize?: number;
}

export interface ProductDetail {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  categoryId: number;
  brandName: string | null;
  options: {
    id: number;
    name: string;
    values: { id: number; name: string; swatchHex: string | null }[];
  }[];
  variants: {
    id: number;
    sku: string;
    price: number;
    optionValueIds: number[];
    availableQuantity: number;
  }[];
  images: ProductImage[];
}

export interface StoreInfo {
  name: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  deliveryFee: number;
  freeDeliveryThreshold: number | null;
  taxRate: number;
}
