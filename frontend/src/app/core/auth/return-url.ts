import { Role } from './auth.models';

const AUTH_PAGES = [
  '/sign-in',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/unauthorized',
];

export function homeFor(role: Role): string {
  return role === 'Admin' ? '/admin' : '/profile';
}

/**
 * Where to go after signing in. The requested address is honoured only if it is a path inside this
 * application that the role may open; anything else (another site, `//host`, backslashes) is ignored.
 */
export function landingUrl(returnUrl: string | null | undefined, role: Role): string {
  if (!returnUrl || !returnUrl.startsWith('/') || returnUrl.startsWith('//')) {
    return homeFor(role);
  }
  // Browsers treat a backslash as a slash and drop tabs and newlines.
  if ([...returnUrl].some((c) => c === '\\' || c.charCodeAt(0) < 32)) {
    return homeFor(role);
  }
  const path = returnUrl.split(/[?#]/)[0];
  const adminOnly = path === '/admin' || path.startsWith('/admin/');
  if (AUTH_PAGES.includes(path) || (adminOnly && role !== 'Admin')) {
    return homeFor(role);
  }
  return returnUrl;
}
