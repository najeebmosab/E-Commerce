import { NavItem } from '../shared/ui/navigation/nav-item';

// Progressive navigation (owner decision): an entry is added here in the stage that builds its page.
// The component gallery shows the complete navigation of the approved design.

export function storeEntries(isAdmin: boolean): NavItem[] {
  const entries: NavItem[] = [
    { id: 'home', label: 'storefront.nav.home', icon: 'bi-house', link: '/', exact: true },
    { id: 'products', label: 'storefront.nav.products', icon: 'bi-grid', link: '/products' },
  ];
  // Hiding the link is a convenience. The route guard and the server decide who gets in.
  if (isAdmin) {
    entries.push({
      id: 'admin',
      label: 'storefront.nav.admin',
      icon: 'bi-speedometer2',
      link: '/admin',
    });
  }
  return entries;
}

/** Administrators do not buy, so they have no cart. */
export function cartEntry(count: number): NavItem {
  return {
    id: 'cart',
    label: 'storefront.nav.cart',
    icon: 'bi-bag',
    link: '/cart',
    badge: count || undefined,
  };
}

export function accountEntry(signedIn: boolean): NavItem {
  return {
    id: 'account',
    label: signedIn ? 'storefront.nav.account' : 'storefront.nav.signIn',
    icon: 'bi-person',
    link: signedIn ? '/profile' : '/sign-in',
  };
}

export const ADMIN_ENTRIES: readonly NavItem[] = [
  { id: 'overview', label: 'admin.nav.overview', icon: 'bi-grid', link: '/admin', exact: true },
  { id: 'products', label: 'admin.nav.products', icon: 'bi-box-seam', link: '/admin/products' },
  { id: 'categories', label: 'admin.nav.categories', icon: 'bi-tags', link: '/admin/categories' },
  { id: 'inventory', label: 'admin.nav.inventory', icon: 'bi-boxes', link: '/admin/inventory' },
];
