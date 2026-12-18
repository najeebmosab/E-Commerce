import { inject } from '@angular/core';
import { CanActivateFn, CanMatchFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { homeFor } from './return-url';

// Guards only steer navigation. Every permission is enforced by the API.

export const signedInGuard: CanActivateFn = (_route, state) =>
  inject(AuthService).signedIn() ||
  inject(Router).createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });

/** Sign-in and registration make no sense for someone already signed in. */
export const guestGuard: CanActivateFn = () => {
  const user = inject(AuthService).user();
  return !user || inject(Router).parseUrl(homeFor(user.role));
};

/** canMatch, so the administration code is not even downloaded by anyone else. */
export const adminGuard: CanMatchFn = (_route, segments) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.signedIn()) {
    const returnUrl = '/' + segments.map((segment) => segment.path).join('/');
    return router.createUrlTree(['/sign-in'], { queryParams: { returnUrl } });
  }
  return auth.isAdmin() || router.parseUrl('/unauthorized');
};

/**
 * Checkout and orders belong to customers. A visitor signs in first and is then brought back; an
 * administrator does not buy, and is told so.
 */
export const customerGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.signedIn()) {
    return router.createUrlTree(['/sign-in'], { queryParams: { returnUrl: state.url } });
  }
  return auth.isAdmin() ? router.parseUrl('/unauthorized') : true;
};
