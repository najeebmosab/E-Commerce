// Captures the two pages that exist only while an order is being placed: the simulated payment page and the order
// confirmation. They need a REAL new order, so this tool refuses to run against ECommerce_Dev: it is meant for an isolated
// restored copy of the final database (ECommerce_Test_*) behind its own API and dev server.
//
//   node capture-order-flow.mjs --app http://localhost:4300 --db ECommerce_Test_SimCheck --out <docs/screenshots dir>
//
// Each shot signs in as a different synthetic customer (password from the git-ignored .local file), puts one product in the cart,
// places the order and photographs the page that follows. Nothing is written to ECommerce_Dev.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const APP = arg('app'); const DB = arg('db'); const OUT = arg('out');
if (!APP || !DB || !OUT) { console.error('--app, --db and --out are required'); process.exit(2); }
if (!/^ECommerce_Test_/.test(DB)) { console.error('Refusing: the order flow may only run against an isolated ECommerce_Test_* copy.'); process.exit(2); }
if (/:4200\/?$/.test(APP)) { console.error('Refusing: port 4200 is the development application.'); process.exit(2); }
const here = path.dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire('C:/Dev/e-ecommerc/e2e/package.json')('@playwright/test');
const VP = { 320: [320, 640], 390: [390, 844], 768: [768, 1024], 1024: [1024, 768], 1440: [1440, 900] };
const sql = (q) => execFileSync('sqlcmd', ['-S', 'localhost', '-E', '-C', '-d', DB, '-h', '-1', '-W', '-s', '|', '-Q', `SET NOCOUNT ON;${q}`], { encoding: 'utf8' }).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
const _chk = sql('SELECT 1').every((l) => !/^Msg /.test(l));
const MASK = JSON.parse(fs.readFileSync(path.join(here, '.local', 'mask.json'), 'utf8'));
const PASSWORD = JSON.parse(fs.readFileSync(path.join(here, '.local', 'demo-customers-ECommerce_Dev.local.json'), 'utf8')).password;
const slug = sql(`SELECT TOP 1 p.Slug FROM Products p WHERE p.Status='Published' AND (SELECT COUNT(*) FROM ProductVariants v WHERE v.ProductId=p.Id AND v.IsActive=1)=1 AND (SELECT SUM(m.QuantityChange) FROM StockMovements m JOIN ProductVariants v ON v.Id=m.VariantId WHERE v.ProductId=p.Id)>40 ORDER BY p.Id`)[0];
if (!slug || /^Msg /.test(slug)) { console.error('No suitable product: ' + slug); process.exit(2); }
// customers with no order waiting for payment and a saved address
const emails = sql(`SELECT TOP 12 u.Email FROM AspNetUsers u WHERE u.Email LIKE '%@example.com' AND NOT EXISTS (SELECT 1 FROM Carts c JOIN CartItems ci ON ci.CartId=c.Id WHERE c.CustomerId=u.Id) AND EXISTS (SELECT 1 FROM CustomerAddresses a WHERE a.UserId=u.Id) AND NOT EXISTS (SELECT 1 FROM Orders o WHERE o.CustomerId=u.Id AND o.Status='PendingPayment') ORDER BY u.Email DESC`);
if (emails.length < 10) { console.error('Not enough customers', emails.length); process.exit(2); }

// [name, method, language, theme, viewport, what to photograph]
const SHOTS = [
  ['storefront/payment-simulator-en-light-1440', 'Electronic', 'en', 'light', 1440, 'pay'],
  ['storefront/payment-simulator-ar-dark-390', 'Electronic', 'ar', 'dark', 390, 'pay'],
  ['storefront/payment-simulator-he-light-768', 'Electronic', 'he', 'light', 768, 'pay'],
  ['storefront/payment-simulator-en-dark-320', 'Electronic', 'en', 'dark', 320, 'pay'],
  ['storefront/payment-failed-en-light-1024', 'Electronic', 'en', 'light', 1024, 'failed'],
  ['storefront/payment-success-en-light-1440', 'Electronic', 'en', 'light', 1440, 'success'],
  ['storefront/payment-success-ar-light-390', 'Electronic', 'ar', 'light', 390, 'success'],
  ['storefront/order-placed-cash-en-light-1440', 'CashOnDelivery', 'en', 'light', 1440, 'placed'],
  ['storefront/order-placed-cash-ar-dark-390', 'CashOnDelivery', 'ar', 'dark', 390, 'placed'],
  ['storefront/order-placed-cash-he-light-1024', 'CashOnDelivery', 'he', 'light', 1024, 'placed'],
  ['storefront/order-placed-cash-en-dark-320', 'CashOnDelivery', 'en', 'dark', 320, 'placed'],
  ['storefront/order-paid-en-light-1440', 'Electronic', 'en', 'light', 1440, 'paid-order'],
];
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const maskScript = `(() => { const pairs = ${JSON.stringify(MASK)}; const run = () => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { let t = n.nodeValue; for (const [a, b] of pairs) if (t.includes(a)) t = t.split(a).join(b); if (t !== n.nodeValue) n.nodeValue = t; } }; run(); })()`;
async function ready(page) {
  await page.waitForLoadState('networkidle').catch(() => {});
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(() => !document.querySelector('app-skeleton, .skeleton, [aria-busy="true"], .spinner'), null, { timeout: 15000 }).catch(() => {});
    await page.waitForFunction(() => [...document.images].every((im) => im.complete && (im.naturalWidth > 0 || !im.currentSrc)), null, { timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(350);
  }
}
const browser = await chromium.launch();
const helper = await (await browser.newContext()).newPage(); await helper.goto('about:blank');
async function toWebp(buf) {
  const out = await helper.evaluate(async (data) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.86)); const ab = new Uint8Array(await blob.arrayBuffer());
    let s = ''; for (let i = 0; i < ab.length; i += 0x8000) s += String.fromCharCode(...ab.subarray(i, i + 0x8000)); return btoa(s);
  }, buf.toString('base64'));
  return Buffer.from(out, 'base64');
}
let failed = 0;
const ONLY = arg('only'); const MISSING = process.argv.includes('--missing');
for (const [i, [name, method, lang, theme, vp, what]] of SHOTS.entries()) {
  if ((ONLY && !name.includes(ONLY)) || (MISSING && fs.existsSync(path.join(OUT, name + '.webp')))) continue;
  const ctx = await browser.newContext({ viewport: { width: VP[vp][0], height: VP[vp][1] } });
  const page = await ctx.newPage();
  try {
    await page.addInitScript(([l, t]) => { try { localStorage.setItem('lang', l); localStorage.setItem('theme', t); } catch {} }, [lang, theme]);
    await page.goto(APP + '/sign-in', { waitUntil: 'networkidle' });
    await page.locator('input[type=email], input[name=email]').first().fill(emails[i]);
    await page.locator('input[type=password]').first().fill(PASSWORD);
    await page.locator('button[type=submit]').first().click();
    await page.waitForURL((u) => !u.pathname.includes('sign-in'), { timeout: 20000 }); await pause(1000);
    await page.goto(APP + `/products/${slug}`, { waitUntil: 'domcontentloaded' }); await ready(page);
    await page.getByTestId('add-to-cart').first().click(); await pause(1200);
    await page.goto(APP + '/checkout', { waitUntil: 'domcontentloaded' }); await ready(page);
    if (method === 'Electronic') await page.locator('#payment-method-Electronic').check({ force: true });
    await page.getByTestId('place-order').waitFor({ state: 'visible' });
    await page.waitForFunction(() => !document.querySelector('[data-testid=place-order]')?.disabled, null, { timeout: 15000 });
    await page.getByTestId('place-order').click();
    if (method === 'Electronic') {
      await page.waitForURL(/\/pay\/ORD-/, { timeout: 30000 });
      if (what === 'failed') { await page.locator('[data-scenario=failure]').click(); await page.getByTestId('try-again').first().waitFor({ timeout: 20000 }); }
      else if (what === 'success' || what === 'paid-order') { await page.locator('[data-scenario=success]').click(); await page.getByTestId('paid-view-order').waitFor({ timeout: 30000 });
        if (what === 'paid-order') { await page.getByTestId('paid-view-order').click(); await page.waitForURL(/\/orders\/ORD-/); } }
    } else await page.waitForURL(/\/orders\/ORD-/, { timeout: 30000 });
    await ready(page); await page.evaluate(maskScript); await pause(300);
    const text = await page.locator('body').innerText();
    if (/not found|cannot reach/i.test(text) || page.url().includes('sign-in')) throw new Error('error or sign-in page');
    const state = await page.evaluate(() => `${document.documentElement.lang}|${document.documentElement.dir}|${document.documentElement.dataset.theme ?? ''}`);
    const full = vp <= 390 || what === 'placed' || what === 'paid-order';
    if (full) await page.evaluate(() => { for (const el of document.querySelectorAll('body *')) { const cs = getComputedStyle(el); if (cs.position === 'fixed' && el.getBoundingClientRect().top > innerHeight / 2) el.style.visibility = 'hidden'; } });
    const webp = await toWebp(await page.screenshot({ fullPage: full, type: 'png' }));
    const file = path.join(OUT, name + '.webp'); fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, webp);
    console.log('ok', name, state, Math.round(webp.length / 1024) + ' KB', page.url().replace(/^https?:\/\/[^/]+/, ''));
  } catch (e) { failed++; console.log('FAIL', name, String(e.message ?? e).split('\n')[0]); }
  await ctx.close();
}
await browser.close(); console.log(failed, 'failed of', SHOTS.length);
