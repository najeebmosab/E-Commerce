import { Routes } from '@angular/router';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    title: 'admin.dashboard.title',
    loadComponent: () => import('./overview/dashboard.page').then((m) => m.AdminDashboardPage),
  },
  {
    path: 'products',
    title: 'admin.products.title',
    loadComponent: () => import('./catalog/products.page').then((m) => m.ProductsPage),
  },
  {
    path: 'products/new',
    title: 'admin.editor.newTitle',
    loadComponent: () => import('./catalog/product-editor.page').then((m) => m.ProductEditorPage),
  },
  {
    path: 'products/:productId',
    title: 'admin.editor.editTitle',
    loadComponent: () => import('./catalog/product-editor.page').then((m) => m.ProductEditorPage),
  },
  {
    path: 'categories',
    title: 'admin.categories.title',
    loadComponent: () => import('./catalog/categories.page').then((m) => m.CategoriesPage),
  },
  {
    path: 'inventory',
    title: 'admin.inventory.title',
    loadComponent: () => import('./inventory/inventory.page').then((m) => m.InventoryPageView),
  },
  {
    path: 'orders',
    title: 'admin.orders.title',
    loadComponent: () => import('./orders/orders.page').then((m) => m.AdminOrdersPage),
  },
  {
    path: 'orders/:orderNumber',
    title: 'admin.orders.detailTitle',
    loadComponent: () => import('./orders/order.page').then((m) => m.AdminOrderPage),
  },
  {
    path: 'coupons',
    title: 'admin.coupons.title',
    loadComponent: () => import('./coupons/coupons.page').then((m) => m.CouponsPage),
  },
  {
    path: 'customers',
    title: 'admin.customers.title',
    loadComponent: () => import('./customers/customers.page').then((m) => m.AdminCustomersPage),
  },
  {
    path: 'customers/:customerId',
    title: 'admin.customers.detailTitle',
    loadComponent: () => import('./customers/customer.page').then((m) => m.AdminCustomerPage),
  },
  {
    path: 'settings',
    title: 'admin.settings.title',
    loadComponent: () => import('./settings/settings.page').then((m) => m.AdminSettingsPage),
  },
];
