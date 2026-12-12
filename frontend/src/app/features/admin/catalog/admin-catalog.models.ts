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
