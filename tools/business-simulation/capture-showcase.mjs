// Captures the public visual showcase from the RUNNING application (original catalogue + the simulated business history).
//
//   node capture-showcase.mjs --out <docs/screenshots dir> [--only <substring>] [--list]
//
// Needs: the app on http://localhost:4200 (API behind it), the demo-customer file written by simulate.mjs (local only), and a
// Chromium started with --remote-debugging-port=9333 in which the administrator is ALREADY signed in (the administrator password
// is never read, stored or typed by this tool). Nothing is created or changed in the application: pages are only opened.
//
// Every file is re-encoded to WebP by Chromium itself (smaller than PNG, no extra dependency). Before each capture the tool waits
// for the route data, every image and the web fonts, and masks the two real-looking accounts of the local developer (see MASK).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('out');
const ONLY = arg('only');
const LIST = process.argv.includes('--list');
const APP = 'http://localhost:4200';
const CDP = arg('cdp', 'http://localhost:9333');
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire('C:/Dev/e-ecommerc/e2e/package.json')('@playwright/test');

const VP = { 320: [320, 640], 390: [390, 844], 768: [768, 1024], 1024: [1024, 768], 1440: [1440, 900], 1920: [1920, 1080] };

// Real-looking developer accounts that exist in the local database are replaced on screen by clearly synthetic values.
// Real-looking values to replace on screen come from a git-ignored local file, so that no personal detail is committed:
// .local/mask.json = [["<real text>", "<neutral replacement>"], ...]. Capturing without it is refused.
const MASK_FILE = path.join(here, '.local', 'mask.json');
if (!fs.existsSync(MASK_FILE)) { console.error('Missing ' + MASK_FILE + ' (list of [real, replacement] pairs for the developer account).'); process.exit(2); }
const MASK = JSON.parse(fs.readFileSync(MASK_FILE, 'utf8'));

const sql = (q) => execFileSync('sqlcmd', ['-S', 'localhost', '-E', '-C', '-d', 'ECommerce_Dev', '-h', '-1', '-W', '-s', '|', '-Q', `SET NOCOUNT ON;${q}`], { encoding: 'utf8' })
  .split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split('|'));
const one = (q) => sql(q)[0]?.[0];

// ---------- representative data (read-only queries) ----------
const demo = JSON.parse(fs.readFileSync(path.join(here, '.local', 'demo-customers-ECommerce_Dev.local.json'), 'utf8'));
const PASSWORD = demo.password;
const custWithOrders = sql(`SELECT TOP 1 u.Email FROM Orders o JOIN AspNetUsers u ON u.Id=o.CustomerId WHERE u.Email LIKE '%@example.com' AND o.CouponCode IS NOT NULL AND o.Status='Delivered' GROUP BY u.Email HAVING COUNT(*)>=3 ORDER BY COUNT(*) DESC, u.Email`)[0]?.[0];
const orderNo = (status, extra = '') => one(`SELECT TOP 1 OrderNumber FROM Orders o WHERE Status='${status}' ${extra} AND CustomerEmail LIKE '%@example.com' ORDER BY PlacedAtUtc DESC`);
const O = {
  delivered: sql(`SELECT TOP 1 o.OrderNumber FROM Orders o JOIN AspNetUsers u ON u.Id=o.CustomerId WHERE u.Email='${custWithOrders}' AND o.Status='Delivered' AND o.CouponCode IS NOT NULL ORDER BY o.PlacedAtUtc DESC`)[0]?.[0],
  shipped: orderNo('Shipped'), processing: orderNo('Processing'), confirmed: orderNo('Confirmed'),
  cancelledRefunded: one(`SELECT TOP 1 OrderNumber FROM Orders WHERE Status='Cancelled' AND PaymentStatus='Refunded' AND CustomerEmail LIKE '%@example.com' ORDER BY PlacedAtUtc DESC`),
  deliveryFailed: one(`SELECT TOP 1 OrderNumber FROM Orders WHERE Status='DeliveryFailed' AND CustomerEmail LIKE '%@example.com' ORDER BY PlacedAtUtc DESC`),
  multiLine: one(`SELECT TOP 1 o.OrderNumber FROM Orders o WHERE o.Status='Delivered' AND o.CustomerEmail LIKE '%@example.com' AND (SELECT COUNT(*) FROM OrderItems i WHERE i.OrderId=o.Id)>=4 ORDER BY o.PlacedAtUtc DESC`),
};
const owner = (n) => one(`SELECT CustomerEmail FROM Orders WHERE OrderNumber='${n}'`);
const slug = {
  main: one(`SELECT TOP 1 p.Slug FROM Products p JOIN Brands b ON b.Id=p.BrandId WHERE p.Status='Published' AND (SELECT COUNT(*) FROM ProductImages i WHERE i.ProductId=p.Id)>=3 AND (SELECT COUNT(*) FROM ProductVariants v WHERE v.ProductId=p.Id)>=3 ORDER BY p.Id`),
  second: one(`SELECT TOP 1 p.Slug FROM Products p WHERE p.Status='Published' AND (SELECT COUNT(*) FROM ProductImages i WHERE i.ProductId=p.Id)>=2 ORDER BY p.Id DESC`),
};
const draft = one(`SELECT TOP 1 Id FROM Products WHERE Status='Published' ORDER BY Id`);
const customerId = one(`SELECT TOP 1 u.Id FROM AspNetUsers u JOIN Orders o ON o.CustomerId=u.Id WHERE u.Email='${custWithOrders}'`);
const categorySlug = one(`SELECT TOP 1 Slug FROM Categories WHERE ParentId IS NOT NULL ORDER BY Id`);

// ---------- manifest ----------
// [folder/name-without-extension, route, lang, theme, viewportKey, role, options]
const S = (name, route, lang = 'en', theme = 'light', vp = 1440, role = 'guest', opt = {}) => ({ name, route, lang, theme, vp, role, ...opt });
const M = [];
// storefront (guest)
for (const w of [320, 390, 768, 1024, 1440, 1920]) M.push(S(`storefront/home-en-light-${w}`, '/', 'en', 'light', w, 'guest', { full: w >= 1024 }));
M.push(S('storefront/home-en-dark-1440', '/', 'en', 'dark'), S('storefront/home-ar-light-1440', '/', 'ar'), S('storefront/home-he-dark-1440', '/', 'he', 'dark'), S('storefront/home-ar-dark-390', '/', 'ar', 'dark', 390));
for (const w of [390, 768, 1440]) M.push(S(`storefront/catalog-en-light-${w}`, '/products', 'en', 'light', w));
M.push(S('storefront/catalog-en-dark-1440', '/products', 'en', 'dark'), S('storefront/catalog-ar-light-1440', '/products', 'ar'), S('storefront/catalog-he-dark-1440', '/products', 'he', 'dark'), S('storefront/catalog-ar-dark-390', '/products', 'ar', 'dark', 390), S('storefront/catalog-he-light-768', '/products', 'he', 'light', 768));
M.push(S('storefront/catalog-search-en-light-1440', '/products?q=lamp', 'en'), S('storefront/catalog-sort-price-en-light-1440', '/products?sort=price_asc', 'en'), S('storefront/catalog-category-en-light-1440', `/products?category=${categorySlug}`, 'en'));
M.push(S('storefront/catalog-filters-en-light-390', '/products?sort=price_desc', 'en', 'light', 390, 'guest', { clickFilters: true }));
for (const w of [390, 768, 1440]) M.push(S(`storefront/product-en-light-${w}`, `/products/${slug.main}`, 'en', 'light', w, 'guest', { full: w === 1440 }));
M.push(S('storefront/product-en-dark-1440', `/products/${slug.main}`, 'en', 'dark'), S('storefront/product-ar-light-390', `/products/${slug.main}`, 'ar', 'light', 390), S('storefront/product-he-dark-1440', `/products/${slug.second}`, 'he', 'dark'), S('storefront/product-ar-dark-1440', `/products/${slug.second}`, 'ar', 'dark'));
M.push(S('storefront/cart-en-light-1440', '/cart', 'en', 'light', 1440, 'cart', { cart: true }), S('storefront/cart-en-dark-390', '/cart', 'en', 'dark', 390, 'cart', { cart: true }), S('storefront/cart-ar-light-1440', '/cart', 'ar', 'light', 1440, 'cart', { cart: true }));
// authentication
M.push(S('auth/sign-in-en-light-1440', '/sign-in'), S('auth/sign-in-en-dark-390', '/sign-in', 'en', 'dark', 390), S('auth/sign-in-ar-light-1440', '/sign-in', 'ar'), S('auth/sign-in-he-dark-1440', '/sign-in', 'he', 'dark'));
M.push(S('auth/register-en-light-1440', '/register'), S('auth/register-ar-light-390', '/register', 'ar', 'light', 390), S('auth/forgot-password-en-light-1440', '/forgot-password'), S('auth/forgot-password-he-light-390', '/forgot-password', 'he', 'light', 390));
M.push(S('auth/not-found-en-light-1440', '/this-page-does-not-exist'));
// customer account
M.push(S('account/profile-en-light-1440', '/profile', 'en', 'light', 1440, 'user:' + custWithOrders), S('account/profile-ar-dark-390', '/profile', 'ar', 'dark', 390, 'user:' + custWithOrders), S('account/profile-he-light-1440', '/profile', 'he', 'light', 1440, 'user:' + custWithOrders));
M.push(S('account/orders-en-light-1440', '/orders', 'en', 'light', 1440, 'user:' + custWithOrders), S('account/orders-en-dark-390', '/orders', 'en', 'dark', 390, 'user:' + custWithOrders), S('account/orders-ar-light-1440', '/orders', 'ar', 'light', 1440, 'user:' + custWithOrders), S('account/orders-he-dark-768', '/orders', 'he', 'dark', 768, 'user:' + custWithOrders));
const U = (n, route, lang = 'en', theme = 'light', vp = 1440, o = {}) => M.push(S(`account/${n}`, route, lang, theme, vp, 'user:' + owner(route.split('/')[2]), o));
for (const [k, o] of [['delivered', O.delivered], ['multi-line', O.multiLine], ['shipped', O.shipped], ['processing', O.processing], ['cancelled-refunded', O.cancelledRefunded], ['delivery-failed', O.deliveryFailed]]) if (o) U(`order-${k}-en-light-1440`, `/orders/${o}`);
if (O.delivered) { U('order-delivered-en-dark-390', `/orders/${O.delivered}`, 'en', 'dark', 390); U('order-delivered-ar-light-1440', `/orders/${O.delivered}`, 'ar'); U('order-delivered-he-dark-1440', `/orders/${O.delivered}`, 'he', 'dark');
  U('invoice-en-light-1440', `/orders/${O.delivered}/invoice`, 'en', 'light', 1440, { full: true }); U('invoice-ar-light-768', `/orders/${O.delivered}/invoice`, 'ar', 'light', 768, { full: true }); U('invoice-en-dark-390', `/orders/${O.delivered}/invoice`, 'en', 'dark', 390, { full: true }); }
M.push(S('storefront/checkout-en-light-1440', '/checkout', 'en', 'light', 1440, 'user:' + custWithOrders, { cart: true }), S('storefront/checkout-en-dark-390', '/checkout', 'en', 'dark', 390, 'user:' + custWithOrders, { cart: true }), S('storefront/checkout-ar-light-1440', '/checkout', 'ar', 'light', 1440, 'user:' + custWithOrders, { cart: true }), S('storefront/checkout-he-dark-1440', '/checkout', 'he', 'dark', 1440, 'user:' + custWithOrders, { cart: true }));
// administration
const A = (n, r, l = 'en', t = 'light', v = 1440, o = {}) => M.push(S(`admin/${n}`, r, l, t, v, 'admin', o));
for (const w of [390, 768, 1024, 1440, 1920]) A(`dashboard-en-light-${w}`, '/admin', 'en', 'light', w);
A('dashboard-en-dark-1440', '/admin', 'en', 'dark'); A('dashboard-ar-light-1440', '/admin', 'ar'); A('dashboard-he-dark-1440', '/admin', 'he', 'dark'); A('dashboard-ar-dark-390', '/admin', 'ar', 'dark', 390);
A('products-en-light-1440', '/admin/products'); A('products-en-dark-390', '/admin/products', 'en', 'dark', 390); A('products-ar-light-1440', '/admin/products', 'ar'); A('product-edit-en-light-1440', `/admin/products/${draft}`, 'en', 'light', 1440, { full: true }); A('product-new-en-light-1440', '/admin/products/new', 'en', 'light', 1440, { full: true });
A('brands-en-light-1440', '/admin/products', 'en', 'light', 1440, { clicks: [/^Brands/] }); A('brands-ar-dark-1440', '/admin/products', 'ar', 'dark', 1440, { clicks: [/^(العلامات|الماركات|العلامات التجارية)/] });
A('categories-en-light-1440', '/admin/categories'); A('categories-he-light-768', '/admin/categories', 'he', 'light', 768);
A('inventory-en-light-1440', '/admin/inventory'); A('inventory-low-en-light-1440', '/admin/inventory', 'en', 'light', 1440, { clicks: [/^Low stock/] }); A('inventory-out-en-dark-1440', '/admin/inventory', 'en', 'dark', 1440, { clicks: [/^Out of stock/] }); A('inventory-ar-light-1440', '/admin/inventory', 'ar'); A('inventory-en-light-390', '/admin/inventory', 'en', 'light', 390);
A('orders-en-light-1440', '/admin/orders'); A('orders-en-dark-390', '/admin/orders', 'en', 'dark', 390); A('orders-ar-dark-1440', '/admin/orders', 'ar', 'dark'); A('orders-he-light-1440', '/admin/orders', 'he'); A('orders-en-light-768', '/admin/orders', 'en', 'light', 768);
A('orders-filter-confirmed-en-light-1440', '/admin/orders', 'en', 'light', 1440, { clicks: [/^Confirmed/] }); A('orders-filter-shipped-en-light-1440', '/admin/orders', 'en', 'light', 1440, { clicks: [/^Shipped/] }); A('orders-filter-refund-en-light-1440', '/admin/orders', 'en', 'light', 1440, { clicks: [/^Refund required/] });
for (const [k, o] of [['delivered', O.delivered], ['processing', O.processing], ['shipped', O.shipped], ['cancelled-refunded', O.cancelledRefunded], ['delivery-failed', O.deliveryFailed]]) if (o) A(`order-${k}-en-light-1440`, `/admin/orders/${o}`, 'en', 'light', 1440, { full: true });
if (O.delivered) { A('order-delivered-ar-dark-1440', `/admin/orders/${O.delivered}`, 'ar', 'dark', 1440, { full: true }); A('order-delivered-en-dark-390', `/admin/orders/${O.delivered}`, 'en', 'dark', 390, { full: true }); A('order-delivered-he-light-768', `/admin/orders/${O.delivered}`, 'he', 'light', 768, { full: true }); }
A('coupons-en-light-1440', '/admin/coupons'); A('coupons-ar-light-1440', '/admin/coupons', 'ar'); A('coupons-en-dark-390', '/admin/coupons', 'en', 'dark', 390);
A('customers-en-light-1440', '/admin/customers'); A('customers-he-dark-1440', '/admin/customers', 'he', 'dark'); A('customers-en-light-390', '/admin/customers', 'en', 'light', 390);
A('customer-detail-en-light-1440', `/admin/customers/${customerId}`, 'en', 'light', 1440, { full: true }); A('customer-detail-ar-light-1440', `/admin/customers/${customerId}`, 'ar', 'light', 1440, { full: true });
A('activity-log-en-light-1440', '/admin/settings', 'en', 'light', 1440, { clicks: [/^Activity log/] }); A('activity-log-ar-light-1440', '/admin/settings', 'ar', 'light', 1440, { clicks: [/(سجل|النشاط)/] });
A('settings-en-light-1440', '/admin/settings', 'en', 'light', 1440, { full: true }); A('settings-ar-dark-1440', '/admin/settings', 'ar', 'dark', 1440, { full: true });

// extra coverage on the narrowest phone (320) and on tablets in landscape (1024)
M.push(S('storefront/catalog-en-light-320', '/products', 'en', 'light', 320), S('storefront/product-en-light-320', `/products/${slug.main}`, 'en', 'light', 320), S('storefront/product-ar-dark-320', `/products/${slug.main}`, 'ar', 'dark', 320), S('storefront/catalog-he-light-320', '/products', 'he', 'light', 320));
M.push(S('storefront/cart-en-light-320', '/cart', 'en', 'light', 320, 'cart', { cart: true }), S('storefront/checkout-en-light-320', '/checkout', 'en', 'light', 320, 'user:' + custWithOrders, { cart: true }), S('storefront/checkout-ar-dark-320', '/checkout', 'ar', 'dark', 320, 'user:' + custWithOrders, { cart: true }));
M.push(S('auth/sign-in-en-light-320', '/sign-in', 'en', 'light', 320), S('auth/register-ar-light-320', '/register', 'ar', 'light', 320));
M.push(S('storefront/catalog-en-light-1024', '/products', 'en', 'light', 1024), S('storefront/catalog-ar-dark-1024', '/products', 'ar', 'dark', 1024), S('storefront/product-en-light-1024', `/products/${slug.main}`, 'en', 'light', 1024), S('storefront/product-he-light-1024', `/products/${slug.second}`, 'he', 'light', 1024));
M.push(S('storefront/cart-en-light-1024', '/cart', 'en', 'light', 1024, 'cart', { cart: true }), S('storefront/checkout-en-light-1024', '/checkout', 'en', 'light', 1024, 'user:' + custWithOrders, { cart: true }));
M.push(S('auth/sign-in-ar-light-1024', '/sign-in', 'ar', 'light', 1024));
M.push(S('account/orders-en-light-320', '/orders', 'en', 'light', 320, 'user:' + custWithOrders), S('account/orders-en-light-1024', '/orders', 'en', 'light', 1024, 'user:' + custWithOrders), S('account/profile-en-light-320', '/profile', 'en', 'light', 320, 'user:' + custWithOrders));
if (O.delivered) { U('order-delivered-en-light-320', `/orders/${O.delivered}`, 'en', 'light', 320); U('order-delivered-ar-dark-320', `/orders/${O.delivered}`, 'ar', 'dark', 320); U('order-delivered-en-light-1024', `/orders/${O.delivered}`, 'en', 'light', 1024); U('invoice-en-light-320', `/orders/${O.delivered}/invoice`, 'en', 'light', 320, { full: true }); U('invoice-he-light-1024', `/orders/${O.delivered}/invoice`, 'he', 'light', 1024, { full: true }); }
if (O.cancelledRefunded) U('order-cancelled-refunded-en-light-320', `/orders/${O.cancelledRefunded}`, 'en', 'light', 320);
A('dashboard-en-light-320', '/admin', 'en', 'light', 320); A('dashboard-ar-dark-1024', '/admin', 'ar', 'dark', 1024); A('dashboard-he-light-1024', '/admin', 'he', 'light', 1024);
A('orders-en-light-320', '/admin/orders', 'en', 'light', 320); A('orders-en-light-1024', '/admin/orders', 'en', 'light', 1024); A('orders-ar-dark-320', '/admin/orders', 'ar', 'dark', 320);
if (O.delivered) { A('order-delivered-en-light-320', `/admin/orders/${O.delivered}`, 'en', 'light', 320, { full: true }); A('order-delivered-en-light-1024', `/admin/orders/${O.delivered}`, 'en', 'light', 1024, { full: true }); }
A('inventory-en-light-320', '/admin/inventory', 'en', 'light', 320); A('inventory-en-light-1024', '/admin/inventory', 'en', 'light', 1024);
A('customers-en-light-320', '/admin/customers', 'en', 'light', 320); A('customers-en-light-1024', '/admin/customers', 'en', 'light', 1024);
A('coupons-he-light-320', '/admin/coupons', 'he', 'light', 320); A('coupons-en-light-1024', '/admin/coupons', 'en', 'light', 1024);
A('products-en-light-320', '/admin/products', 'en', 'light', 320); A('products-en-light-1024', '/admin/products', 'en', 'light', 1024);
A('settings-en-light-1024', '/admin/settings', 'en', 'light', 1024, { full: true });

if (LIST) { for (const s of M) console.log(s.name, s.route, s.lang, s.theme, s.vp, s.role); console.log(M.length, 'shots'); process.exit(0); }
if (!OUT) { console.error('--out is required'); process.exit(2); }

// ---------- capture ----------
async function ready(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.locator('main, [role=main], app-root').first().waitFor({ timeout: 20000 });
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => !document.querySelector('app-skeleton, .skeleton, [aria-busy="true"], .spinner, mat-spinner'), null, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => [...document.images].every((im) => im.complete && (im.naturalWidth > 0 || !im.currentSrc)), null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(350);
  }
}
const maskScript = (pairs) => `(() => {
  const pairs = ${JSON.stringify(pairs)};
  const run = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { let t = n.nodeValue; for (const [a, b] of pairs) if (t.includes(a)) t = t.split(a).join(b); if (t !== n.nodeValue) n.nodeValue = t; }
    for (const el of document.querySelectorAll('input')) { let v = el.value; for (const [a, b] of pairs) if (v && v.includes(a)) v = v.split(a).join(b); if (v !== el.value) el.value = v; } };
  run(); new MutationObserver(run).observe(document.body, { childList: true, subtree: true, characterData: true });
})()`;

async function toWebp(helper, buf) {
  const b64 = buf.toString('base64');
  const out = await helper.evaluate(async (data) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)); const ab = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < ab.length; i += 0x8000) s += String.fromCharCode(...ab.subarray(i, i + 0x8000)); return btoa(s);
  }, b64);
  return Buffer.from(out, 'base64');
}

const BAD = /Order not found|Cannot reach the server|Check your connection/i;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// One navigation per picture (never a reload): aborting the page's in-flight token refresh would make the application's
// refresh-token reuse detection do its job and sign the browser out.
async function open(page, s) {
  await page.addInitScript(([l, t]) => { try { localStorage.setItem('lang', l); localStorage.setItem('theme', t); } catch { /* ignore */ } }, [s.lang, s.theme]);
  await page.goto(APP + s.route, { waitUntil: 'domcontentloaded' });
  await ready(page);
}
const signedOut = (page, s) => !s.route.startsWith('/sign-in') && !s.route.startsWith('/register') && !s.route.startsWith('/forgot') && page.url().includes('/sign-in');

async function capture(page, helper, s) {
  const [w, h] = VP[s.vp];
  await page.setViewportSize({ width: w, height: h });
  let attempt = 0;
  for (;;) {
    attempt++;
    await open(page, s);
    for (const rx of s.clicks ?? []) {
      const target = page.getByRole('button', { name: rx }).first();
      const el = (await target.count()) ? target : page.getByText(rx).first();
      await el.click({ timeout: 8000 }); await pause(500); await ready(page);
    }
    if (s.clickFilters) { const b = page.getByRole('button', { name: /filter/i }).first(); if (await b.count()) { await b.click().catch(() => {}); await pause(500); } }
    const text = await page.locator('body').innerText();
    const bad = signedOut(page, s) ? 'landed on the sign-in page' : (!s.expectBad && BAD.test(text)) ? 'error text on the page' : null;
    if (!bad) break;
    if (attempt >= 3) throw new Error(bad);
    await pause(1500);
  }
  await page.evaluate(maskScript(MASK)); await pause(250);
  const state = await page.evaluate(() => `${document.documentElement.lang}|${document.documentElement.dir}|${document.documentElement.dataset.theme ?? ''}`);
  const fullPage = !!s.full || w === 320;   // the narrowest phone is photographed in full, not only its first screen
  if (fullPage) await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) { const cs = getComputedStyle(el); if (cs.position === 'fixed' && el.getBoundingClientRect().top > innerHeight / 2) el.style.visibility = 'hidden'; } });   // a fixed bottom bar would float in the middle of a full-page picture
  const png = await page.screenshot({ fullPage, type: 'png' });
  const webp = await toWebp(helper, png);
  const file = path.join(OUT, s.name + '.webp'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, webp);
  await pause(600);
  return { state, kb: Math.round(webp.length / 1024) };
}

const MISSING = process.argv.includes('--missing');   // only the pictures whose file does not exist yet
const todo = M.filter((s) => (!ONLY || new RegExp(ONLY).test(s.name)) && (!MISSING || !fs.existsSync(path.join(OUT, s.name + '.webp'))));
const guest = await chromium.launch();
const adminBrowser = await chromium.connectOverCDP(CDP);
const log = []; const ctxs = {}; const pages = {};
const helperPage = await (await guest.newContext()).newPage(); await helperPage.goto('about:blank');
async function sessionFor(role) {
  if (pages[role]) return pages[role];
  let ctx;
  if (role === 'admin') ctx = adminBrowser.contexts()[0];
  else ctx = await guest.newContext({ viewport: { width: 1440, height: 900 } });
  ctxs[role] = ctx;
  if (role.startsWith('user:')) {
    const p = await ctx.newPage();
    await p.goto(APP + '/sign-in', { waitUntil: 'networkidle' });
    await p.locator('input[type=email], input[name=email]').first().fill(role.slice(5));
    await p.locator('input[type=password]').first().fill(PASSWORD);
    await p.locator('button[type=submit]').first().click();
    await p.waitForURL((u) => !u.pathname.includes('sign-in'), { timeout: 20000 });
    await p.waitForLoadState('networkidle'); await pause(1200);
    pages[role] = p;
  } else pages[role] = await ctx.newPage();
  return pages[role];
}
// The only state the tool ever writes is a shopping cart (the cart and checkout pages need one). It puts one product in, and removes it again afterwards.
async function addToCart(page, s) {
  const [w, h] = VP[s.vp]; await page.setViewportSize({ width: w, height: h });
  await page.addInitScript(([l, t]) => { try { localStorage.setItem('lang', 'en'); localStorage.setItem('theme', t); } catch { /* ignore */ } }, ['en', s.theme]);
  await page.goto(APP + `/products/${slug.main}`, { waitUntil: 'domcontentloaded' }); await ready(page);
  const add = page.getByRole('button', { name: /add to cart/i }).first();
  await add.click(); await pause(1200);
}
async function emptyCart(page) {
  await page.goto(APP + '/cart', { waitUntil: 'domcontentloaded' }); await ready(page);
  for (let i = 0; i < 12; i++) { const rm = page.getByTestId('remove-line').first(); if (!(await rm.count())) break; await rm.click().catch(() => {}); await pause(1100); }
  if (await page.getByTestId('cart-line').count()) throw new Error('the cart could not be emptied');
}
let cartRole = null;
for (const s of todo) {
  try {
    const page = await sessionFor(s.role === 'cart' ? 'guest-cart' : s.role === 'guest' ? 'guest' : s.role);
    if (s.cart) { await emptyCart(page); await addToCart(page, s); cartRole = s.role; }
    const r = await capture(page, helperPage, s);
    log.push({ ...s, ...r }); console.log('ok', s.name, r.state, r.kb + ' KB');
  } catch (e) { log.push({ ...s, error: String(e.message ?? e).split('\n')[0] }); console.log('FAIL', s.name, String(e.message ?? e).split('\n')[0]); }
}
// leave no cart behind
for (const role of Object.keys(pages)) if (role.startsWith('user:') || role === 'guest-cart') await emptyCart(pages[role]).catch(() => {});
fs.writeFileSync(path.join(here, '.local', 'capture-log.json'), JSON.stringify(log, null, 1));
for (const p of Object.values(pages)) await p.close().catch(() => {});
await guest.close(); await adminBrowser.close();
console.log(log.filter((l) => l.error).length, 'failed of', todo.length);
