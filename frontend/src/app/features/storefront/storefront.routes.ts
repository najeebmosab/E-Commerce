import { Routes } from '@angular/router';

export const STOREFRONT_ROUTES: Routes = [
  {
    path: '',
    // A temporary screen that verifies the foundation. The real home page replaces it.
    loadComponent: () => import('./foundation/foundation.page').then((m) => m.FoundationPage),
  },
];
