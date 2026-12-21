// Generates docs/visual-showcase/*.md and docs/screenshots/INVENTORY.md from the files that capture-showcase.mjs really wrote,
// so a page can never link to a picture that does not exist. Usage: node build-showcase-docs.mjs <repo root>
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] ?? 'C:/Dev/e-ecommerc';
const shots = path.join(root, 'docs/screenshots');
const out = path.join(root, 'docs/visual-showcase');
fs.mkdirSync(out, { recursive: true });

const AREAS = {
  storefront: ['Storefront', 'The public shop: home, catalog with search, sorting and category filters, product pages, cart and checkout.'],
  auth: ['Authentication', 'Sign-in, registration, password recovery and the not-found page.'],
  account: ['Customer account', 'Profile and addresses, order history, order details at every stage, and the demonstration invoice.'],
  admin: ['Administration', 'Dashboard, products, categories, inventory, orders, coupons, customers and store settings.'],
};
const PAGE = {
  home: 'Home', catalog: 'Catalog', 'catalog-search': 'Catalog: search', 'catalog-sort-price': 'Catalog: sorted by price', 'catalog-category': 'Catalog: one category', 'catalog-filters': 'Catalog: filters on a phone',
  product: 'Product page', cart: 'Cart', checkout: 'Checkout', 'sign-in': 'Sign in', register: 'Register', 'forgot-password': 'Forgot password', 'not-found': 'Page not found',
  profile: 'Profile and addresses', orders: 'Order history', 'order-delivered': 'Order: delivered, with coupon', 'order-multi-line': 'Order: several products', 'order-shipped': 'Order: shipped', 'order-processing': 'Order: processing',
  'order-cancelled-refunded': 'Order: cancelled and refunded', 'order-delivery-failed': 'Order: delivery failed', invoice: 'Invoice', 'payment-simulator': 'Payment page (simulated gateway)', 'payment-failed': 'Payment: declined, try again', 'payment-success': 'Payment: succeeded', 'order-placed-cash': 'Order confirmation (cash on delivery)', 'order-paid': 'Order after a successful payment',
  dashboard: 'Dashboard', products: 'Products', 'product-edit': 'Product: edit', 'product-new': 'Product: create', categories: 'Categories', inventory: 'Inventory', 'inventory-low': 'Inventory: low stock', 'inventory-out': 'Inventory: out of stock',
  'orders-filter-confirmed': 'Orders: confirmed', 'orders-filter-shipped': 'Orders: shipped', coupons: 'Coupons', customers: 'Customers', 'customer-detail': 'Customer: detail', settings: 'Settings',
};
const PAGE_ADMIN = { orders: 'Orders', 'activity-log': 'Activity log', brands: 'Brands', 'orders-filter-refund': 'Orders: refund required' };
const name = (area, p) => (area === 'admin' ? PAGE_ADMIN[p] : undefined) ?? PAGE[p] ?? p;
const LANG = { en: 'English', ar: 'Arabic (RTL)', he: 'Hebrew (RTL)' };
const THEME = { light: 'light', dark: 'dark' };
const KIND = (w) => (w <= 390 ? 'phone' : w <= 1024 ? 'tablet' : 'desktop');

const files = [];
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (p.endsWith('.webp')) files.push(p); } };
for (const a of Object.keys(AREAS)) if (fs.existsSync(path.join(shots, a))) walk(path.join(shots, a));
const items = files.map((f) => {
  const rel = path.relative(shots, f).replaceAll('\\', '/'); const area = rel.split('/')[0]; const base = path.basename(f, '.webp');
  const m = base.match(/^(.*)-(en|ar|he)-(light|dark)-(\d+)$/); if (!m) throw new Error('unexpected name ' + rel);
  return { rel, area, page: m[1], lang: m[2], theme: m[3], width: Number(m[4]), kb: Math.round(fs.statSync(f).size / 1024) };
});

const cell = (it, from) => `<a href="${from}${it.rel}"><img src="${from}${it.rel}" width="${it.width <= 390 ? 150 : it.width <= 1024 ? 230 : 300}" alt="${name(it.area, it.page)}, ${LANG[it.lang]}, ${it.theme} theme, ${it.width}px wide"></a><br><sub>${LANG[it.lang]} · ${it.theme} · ${it.width}px (${KIND(it.width)})</sub>`;

const toc = [];
for (const [area, [title, blurb]] of Object.entries(AREAS)) {
  const list = items.filter((i) => i.area === area);
  if (!list.length) continue;
  const pages = [...new Set(list.map((i) => i.page))];
  let md = `# Visual showcase: ${title}\n\n${blurb}\n\n> Every picture is a screenshot of the **running application** with its original demo catalogue and the **synthetic** twelve-month business history described in [the business simulation](../business-workflows/BUSINESS_SIMULATION.md). Customers, orders and payments are fictional; there is no real customer, revenue or personal data. [Back to the showcase index](README.md).\n\n`;
  for (const p of pages) {
    const group = list.filter((i) => i.page === p).sort((a, b) => a.lang.localeCompare(b.lang) || a.theme.localeCompare(b.theme) || a.width - b.width);
    md += `## ${name(list[0].area, p)}\n\n`;
    for (let i = 0; i < group.length; i += 3) {
      const row = group.slice(i, i + 3);
      md += `| ${row.map(() => '').join(' | ')} |\n|${row.map(() => '---').join('|')}|\n| ${row.map((r) => cell(r, '../screenshots/')).join(' | ')} |\n\n`;
    }
  }
  fs.writeFileSync(path.join(out, `${area}.md`), md);
  toc.push(`| [${title}](${area}.md) | ${blurb} | ${list.length} |`);
}

const byLang = Object.fromEntries(Object.keys(LANG).map((l) => [l, items.filter((i) => i.lang === l).length]));
const byTheme = { light: items.filter((i) => i.theme === 'light').length, dark: items.filter((i) => i.theme === 'dark').length };
const byWidth = {}; for (const i of items) byWidth[i.width] = (byWidth[i.width] || 0) + 1;
const total = items.reduce((s, i) => s + i.kb, 0);
const index = `# Visual showcase

A tour of the implemented Tessel application, organised by area. Each page shows the same screens across **devices** (320, 390, 768, 1024, 1440 and 1920 px wide), **languages** (English, plus Arabic and Hebrew mirrored right-to-left) and **themes** (light and dark). The set is deliberately selective rather than a full cross-product: every implemented page has a baseline picture and the variations that show something different.

> **These are synthetic demonstration data.** The shop is a portfolio project: it has no real customers, orders or revenue. The twelve months of activity (100 fictional customers on \`example.com\` addresses, 500 orders, 15 coupons, payments through the sandbox simulator, refunds, restocks) was generated through the application's own API; see [Business simulation](../business-workflows/BUSINESS_SIMULATION.md). Product pictures are the project's own 3D illustrations.

| Area | What it covers | Pictures |
|---|---|---|
${toc.join('\n')}

## Coverage at a glance

- **${items.length} pictures**, ${total >= 1024 ? (total / 1024).toFixed(1) + ' MB' : total + ' KB'} in total (WebP, re-encoded by Chromium from the PNG capture).
- Languages: English ${byLang.en}, Arabic ${byLang.ar}, Hebrew ${byLang.he}. Themes: light ${byTheme.light}, dark ${byTheme.dark}.
- Widths: ${Object.entries(byWidth).sort((a, b) => a[0] - b[0]).map(([w, n]) => `${w}px × ${n}`).join(', ')}.
- A complete file list is in [docs/screenshots/INVENTORY.md](../screenshots/INVENTORY.md).

## Related

- [User guide](../user-guide/README.md): how to use each part of the application, with these pictures.
- [Business workflows](../business-workflows/README.md): the commercial processes (buying, fulfilment, inventory, coupons, refunds) and how the parts work together.
- [How the pictures are made](../screenshots/README.md).

## What is not here, because it does not exist

Brand management (the *Brands* panel on the Products page) and the activity log (*Settings → Activity log*) are covered. The application has **no** separate reports or analytics page beyond the dashboard, no users-and-roles page, no returns workflow and no reviews. Nothing is mocked up for them. See [Known limitations](../../README.md#known-limitations-and-honest-scope).
`;
fs.writeFileSync(path.join(out, 'README.md'), index);

let inv = `# Screenshot inventory\n\nGenerated by \`tools/business-simulation/build-showcase-docs.mjs\`. ${items.length} files, ${total} KB.\n\n| File | Page | Language | Theme | Width | KB |\n|---|---|---|---|---|---|\n`;
for (const i of items.sort((a, b) => a.rel.localeCompare(b.rel))) inv += `| [${i.rel}](${i.rel}) | ${name(i.area, i.page)} | ${LANG[i.lang]} | ${i.theme} | ${i.width} | ${i.kb} |\n`;
fs.writeFileSync(path.join(shots, 'INVENTORY.md'), inv);
console.log(items.length, 'pictures,', total, 'KB;', Object.keys(AREAS).length, 'area pages written');
