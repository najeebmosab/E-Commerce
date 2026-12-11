// Sample data for the component gallery only. This folder is not part of the production build.
import { Backdrop } from '../../shared/ui/display/product-stage';
import { ChipTone } from '../../shared/ui/display/status-chip';
import { NavItem } from '../../shared/ui/navigation/nav-item';

export const COLOURS = [
  '--bg',
  '--surface-2',
  '--ink',
  '--muted',
  '--brand',
  '--brand-soft',
  '--ok',
  '--warn',
  '--danger',
  '--rail',
];

interface SampleProduct {
  id: string;
  price: number;
  quantity: number;
  backdrop: Backdrop;
}

export const PRODUCTS: readonly SampleProduct[] = [
  { id: 'lamp', price: 349, quantity: 12, backdrop: 'sun' },
  { id: 'vase', price: 189.9, quantity: 3, backdrop: 'sage' },
  { id: 'mug', price: 59, quantity: 0, backdrop: 'sky' },
  { id: 'teapot', price: 1234567.5, quantity: 40, backdrop: 'rose' },
];

export interface SampleOrder {
  id: string;
  customer: string;
  total: number;
  tone: ChipTone;
}

export const ORDERS: readonly SampleOrder[] = [
  { id: 'TS-1042', customer: 'maya.cohen@example.com', total: 598, tone: 'ok' },
  {
    id: 'TS-1041',
    customer: 'a.very.long.address.that.must.wrap@subdomain.example.com',
    total: 1234567.5,
    tone: 'warn',
  },
  { id: 'TS-1040', customer: 'سلمى خوري', total: 59, tone: 'danger' },
];

const entry = (id: string, icon: string, badge?: number): NavItem => ({
  id,
  icon,
  badge,
  label: `gallery.nav.${id}`,
});

// The complete navigation of the approved design. The application itself lists only what exists.
export const STORE_NAV: readonly NavItem[] = [
  entry('shop', 'bi-house'),
  entry('categories', 'bi-grid'),
  entry('cart', 'bi-bag', 2),
  entry('account', 'bi-person'),
];

export const ADMIN_NAV: readonly NavItem[] = [
  entry('dashboard', 'bi-speedometer2'),
  entry('products', 'bi-box-seam'),
  entry('categories', 'bi-grid'),
  entry('inventory', 'bi-boxes'),
  entry('orders', 'bi-receipt', 5),
  entry('customers', 'bi-people'),
  entry('coupons', 'bi-ticket-perforated'),
  entry('settings', 'bi-gear'),
];

export const ADMIN_TABS: readonly NavItem[] = [
  ...ADMIN_NAV.filter((i) => ['dashboard', 'products', 'orders', 'inventory'].includes(i.id)),
  entry('more', 'bi-three-dots'),
];
