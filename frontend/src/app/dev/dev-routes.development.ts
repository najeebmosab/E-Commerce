import { Routes } from '@angular/router';

export const DEV_ROUTES: Routes = [
  {
    path: 'dev/gallery',
    title: 'gallery.pageTitle',
    loadComponent: () => import('./gallery/gallery.page').then((m) => m.GalleryPage),
  },
];
