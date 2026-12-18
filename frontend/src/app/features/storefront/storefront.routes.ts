import { Routes } from '@angular/router';
import { customerGuard } from '../../core/auth/auth.guards';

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
    path: 'checkout',
    title: 'storefront.checkout.title',
    canActivate: [customerGuard],
    loadComponent: () => import('./checkout/checkout.page').then((m) => m.CheckoutPage),
  },
  {
    path: 'orders',
    title: 'storefront.orders.title',
    canActivate: [customerGuard],
    loadComponent: () => import('./orders/orders.page').then((m) => m.OrdersPage),
  },
  {
    path: 'orders/:orderNumber',
    title: 'storefront.orders.detailTitle',
    canActivate: [customerGuard],
    loadComponent: () => import('./orders/order.page').then((m) => m.OrderPage),
  },
  {
    path: 'orders/:orderNumber/invoice',
    title: 'storefront.invoice.title',
    canActivate: [customerGuard],
    loadComponent: () => import('./orders/invoice.page').then((m) => m.InvoicePage),
  },
  {
    path: 'pay/:orderNumber',
    title: 'storefront.pay.title',
    canActivate: [customerGuard],
    loadComponent: () => import('./payment/pay.page').then((m) => m.PayPage),
  },
  {
    path: 'products/:slug',
    title: 'storefront.product.title',
    loadComponent: () => import('./product/product.page').then((m) => m.ProductPage),
  },
];
