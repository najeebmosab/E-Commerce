import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    title: 'admin.pageTitle',
    loadComponent: () => import('./admin-placeholder.page').then((m) => m.AdminPlaceholderPage),
  },
  {
    path: 'products',
    title: 'admin.products.title',
    loadComponent: () => import('./catalog/products.page').then((m) => m.ProductsPage),
  },
  {
    path: 'categories',
    title: 'admin.categories.title',
    loadComponent: () => import('./catalog/categories.page').then((m) => m.CategoriesPage),
  },
];
