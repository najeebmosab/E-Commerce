import { Routes } from '@angular/router';
import { adminGuard, guestGuard, signedInGuard } from './core/auth/auth.guards';
import { DEV_ROUTES } from './dev/dev-routes';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/storefront-layout').then((m) => m.StorefrontLayout),
    children: [
      ...DEV_ROUTES,
      {
        path: '',
        pathMatch: 'full',
        title: 'storefront.home.pageTitle',
        loadChildren: () =>
          import('./features/storefront/storefront.routes').then((m) => m.STOREFRONT_ROUTES),
      },
      {
        // One sign-in page for customers and administrators.
        path: 'sign-in',
        title: 'auth.signIn.title',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/sign-in.page').then((m) => m.SignInPage),
      },
      {
        path: 'register',
        title: 'auth.register.title',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/auth/register.page').then((m) => m.RegisterPage),
      },
      {
        path: 'forgot-password',
        title: 'auth.forgot.title',
        loadComponent: () =>
          import('./features/auth/forgot-password.page').then((m) => m.ForgotPasswordPage),
      },
      {
        path: 'reset-password',
        title: 'auth.reset.title',
        loadComponent: () =>
          import('./features/auth/reset-password.page').then((m) => m.ResetPasswordPage),
      },
      {
        path: 'profile',
        title: 'auth.profile.title',
        canActivate: [signedInGuard],
        loadComponent: () => import('./features/account/profile.page').then((m) => m.ProfilePage),
      },
      {
        path: 'unauthorized',
        title: 'auth.unauthorized.title',
        loadComponent: () =>
          import('./features/auth/unauthorized.page').then((m) => m.UnauthorizedPage),
      },
    ],
  },
  {
    // Administration features come in later stages; the area is already closed to everyone else.
    path: 'admin',
    canMatch: [adminGuard],
    loadComponent: () => import('./layouts/admin-layout').then((m) => m.AdminLayout),
    loadChildren: () => import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    // After the administration routes, so that it only catches what nothing else matched.
    path: '',
    loadComponent: () => import('./layouts/storefront-layout').then((m) => m.StorefrontLayout),
    children: [
      {
        path: '**',
        title: 'common.notFound.title',
        loadComponent: () =>
          import('./features/not-found/not-found.page').then((m) => m.NotFoundPage),
      },
    ],
  },
];
