import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    title: 'admin.pageTitle',
    loadComponent: () => import('./admin-placeholder.page').then((m) => m.AdminPlaceholderPage),
  },
];
