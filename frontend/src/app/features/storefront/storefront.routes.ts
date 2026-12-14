import { Routes } from '@angular/router';

export const STOREFRONT_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'storefront.home.pageTitle',
    loadComponent: () => import('./home/home.page').then((m) => m.HomePage),
  },
  {
    path: 'products',
    title: 'storefront.products.title',
    loadComponent: () => import('./products/products.page').then((m) => m.ProductsPage),
  },
  {
    path: 'cart',
    title: 'storefront.cart.title',
    loadComponent: () => import('./cart/cart.page').then((m) => m.CartPage),
  },
  {
    path: 'products/:slug',
    title: 'storefront.product.title',
    loadComponent: () => import('./product/product.page').then((m) => m.ProductPage),
  },
];
