import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/storefront-layout').then((m) => m.StorefrontLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        title: 'foundation.pageTitle',
        loadChildren: () =>
          import('./features/storefront/storefront.routes').then((m) => m.STOREFRONT_ROUTES),
      },
    ],
  },
  {
    // No sign-in exists yet, so this area holds nothing but a notice (Stage 02 adds the guard).
    path: 'admin',
    loadComponent: () => import('./layouts/admin-layout').then((m) => m.AdminLayout),
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: '**',
    title: 'common.notFound.title',
    loadComponent: () => import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
  },
];
