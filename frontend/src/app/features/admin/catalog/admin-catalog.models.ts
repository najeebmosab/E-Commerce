import { LocalizedText } from '../../../core/catalog/catalog.models';

export interface AdminCategory {
  id: number;
  parentId: number | null;
  name: LocalizedText;
  sortOrder: number;
  productCount: number;
  childCount: number;
  rowVersion: string;
}

export interface CategoryInput {
  name: LocalizedText;
  parentId: number | null;
  sortOrder?: number | null;
  rowVersion?: string;
}

export interface AdminBrand {
  id: number;
  name: string;
  productCount: number;
  rowVersion: string;
}

export type ProductStatus = 'Draft' | 'Published' | 'Archived';

export interface AdminOptionValue {
  id: number;
  name: LocalizedText;
  swatchHex: string | null;
}

export interface AdminOption {
  id: number;
  name: LocalizedText;
  values: AdminOptionValue[];
}

export interface AdminVariant {
  id: number;
  sku: string;
  price: number;
  isActive: boolean;
  optionValueIds: number[];
  stock: number;
  rowVersion: string;
}

export interface AdminImage {
  id: number;
  url: string;
  alt: LocalizedText;
  optionValueId: number | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface AdminProduct {
  id: number;
  slug: string;
  status: ProductStatus;
  name: LocalizedText;
  description: LocalizedText;
  categoryId: number;
  brandId: number | null;
  options: AdminOption[];
  variants: AdminVariant[];
  images: AdminImage[];
  rowVersion: string;
}

export interface ProductInput {
  name: LocalizedText;
  description: LocalizedText;
  categoryId: number;
  brandId: number | null;
  rowVersion?: string;
}

export interface OptionInput {
  id: number | null;
  name: LocalizedText;
  values: { id: number | null; name: LocalizedText; swatchHex: string | null }[];
}

export interface VariantCreate {
  sku: string;
  price: number;
  optionValueIds: number[];
  initialStock: number;
}

export interface VariantUpdate {
  sku: string;
  price: number;
  isActive: boolean;
  rowVersion: string;
}

export interface ImageUpdate {
  alt: LocalizedText;
  optionValueId: number | null;
  isPrimary: boolean;
  sortOrder: number;
}

export interface AdminProductSummary {
  id: number;
  name: string;
  status: ProductStatus;
  categoryName: string;
  brandName: string | null;
  priceFrom: number | null;
  totalStock: number;
  imageUrl: string | null;
  variantCount: number;
  sku: string | null;
}

export interface AdminProductPage {
  items: AdminProductSummary[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  statusCounts: { all: number; draft: number; published: number; archived: number };
}
