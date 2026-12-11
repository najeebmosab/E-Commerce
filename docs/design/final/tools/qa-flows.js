// Clicks through the connected customer and admin flows with mock data, plus keyboard,
// dialog focus, reduced motion, preferences and the preview hub.
// Run with Playwright MCP while tools/serve.mjs serves port 4318.
async (page) => {
  const base = 'http://127.0.0.1:4318/';
  const results = [], errors = [];
  for (const e of ['pageerror', 'console']) page.removeAllListeners(e);
  page.on('pageerror', e => errors.push(page.url().replace(base, '') + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url().replace(base, '') + ' ' + m.text()); });
  page.setDefaultTimeout(4000);
  const $ = s => page.locator(s).first();
  const check = async (name, fn) => {
    try { const r = await fn(); results.push({ name, ok: r !== false }); }
    catch (e) { results.push({ name, ok: false, why: e.message.split('\n')[0] }); }
  };
  const open = async (p, q = '') => { await page.goto(`${base}pages/${p}.html?lang=en&theme=light&${q}`, { waitUntil: 'load' }); };
  const reset = async () => { await open('home'); await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); }); };
  const db = fn => page.evaluate(fn);
  const text = async s => (await $(s).innerText()).trim();
  const has = async s => (await page.locator(s).count()) > 0;
  const visible = async s => { await $(s).waitFor({ state: 'visible' }); return true; };
  const dialogSubmit = () => page.locator('dialog.modal[open] .modal-foot button:not([type=button])').click();
  const toast = async part => { await page.locator('.toast.show', { hasText: part }).waitFor(); return true; };

  await page.setViewportSize({ width: 390, height: 844 });
  await reset();

  /* ---- shopping ---- */
  await check('home: a product card opens its product page', async () => { await open('home'); await $('.card h3 a').click(); await page.waitForURL(/product\.html/); return true; });
  await check('products: search narrows the list', async () => { await open('products'); const all = await page.locator('#results .card').count(); await $('#store-q').fill('lamp'); await $('#store-q').press('Enter'); await page.waitForURL(/q=lamp/); await page.waitForLoadState('load'); const n = await page.locator('#results .card').count(); return n > 0 && n < all; });
  await check('products: no match shows an empty state with a way out', async () => { await $('#store-q').fill('zzzz'); await $('#store-q').press('Enter'); await page.waitForURL(/q=zzzz/); await visible('#results .empty'); await $('#results [data-act="clear-filters"]').click(); return (await page.locator('#results .card').count()) > 0; });
  await check('products: filter dialog opens and Escape returns focus', async () => { await $('.filter-open').click(); await visible('dialog[open]'); await page.keyboard.press('Escape'); await page.waitForTimeout(80); return page.evaluate(() => !document.querySelector('dialog[open]') && document.activeElement.matches('.filter-open')); });
  await check('product: choose variant and add to cart updates the count', async () => { await open('product', 'id=lamp'); await $('[data-act="color"][data-value="ink"]').click(); await $('#buybar [data-act="buy"]').click(); await toast('cart'); return (await db(() => JSON.parse(localStorage.getItem('tessel-final-db')).cart.length)) === 3; });
  await check('product: out of stock cannot be added', async () => { await open('product', 'state=soldout'); return $('#buybar [data-act="buy"]').isDisabled(); });
  await check('cart: quantity changes the total', async () => { await open('cart'); const before = await text('#dock .dock-total b'); await $('[data-act="line-qty"][data-id="mug"][data-by="1"]').click(); return before !== await text('#dock .dock-total b'); });
  await check('cart: remove then undo restores the line', async () => { const n = await page.locator('.lines > li').count(); await $('[data-act="line-remove"][data-id="mug"]').click(); if ((await page.locator('.lines > li').count()) !== n - 1) return false; await $('.toast button').click(); return (await page.locator('.lines > li').count()) === n; });
  await check('cart: unavailable item blocks checkout', async () => { await open('cart', 'state=issues'); return $('#dock button.btn').isDisabled(); });

  /* ---- checkout ---- */
  await check('checkout: new address is validated', async () => { await open('checkout'); await $('input[name="address"][value="new"]').check({ force: true }); await $('#step-form .next-step').click(); await visible('.error-summary'); return page.evaluate(() => document.activeElement.matches('.error-summary')); });
  await check('checkout: saved address continues to payment', async () => { await $('input[name="address"][value="a1"]').check({ force: true }); await $('#step-form .next-step').click(); return visible('#coupon'); });
  await check('checkout: expired coupon is explained', async () => { await $('#coupon').fill('SUMMER15'); await $('[data-act="apply-coupon"]').click(); return visible('.coupon .err:not([hidden])'); });
  await check('checkout: valid coupon applies a discount', async () => { await $('#coupon').fill('save30'); await $('[data-act="apply-coupon"]').click(); return visible('#coupon-result .applied'); });
  await check('checkout: place order reaches the sandbox payment', async () => { await $('#step-form .next-step').click(); await $('[data-act="place"]').click(); return visible('[data-act="pay"][data-ok="1"]'); });
  await check('checkout: failed payment offers retry', async () => { await $('[data-act="pay"]:not([data-ok])').click(); return visible('[data-act="repay"]'); });
  await check('checkout: retry succeeds and confirms', async () => { await $('[data-act="repay"]').click(); await $('[data-act="pay"][data-ok="1"]').click(); return visible('.result.ok'); });
  await check('checkout: cart is emptied and order stored as paid', async () => db(() => { const d = JSON.parse(localStorage.getItem('tessel-final-db')); return d.cart.length === 0 && d.orders[0].payment === 'paid' && d.orders[0].status === 'confirmed' && d.orders[0].discount === 30; }));
  await check('orders: the new order is listed and can be cancelled', async () => { await open('orders'); await $('.order-list a').click(); await $('[data-act="cancel-order"]').click(); await dialogSubmit(); await toast(''); return db(() => { const o = JSON.parse(localStorage.getItem('tessel-final-db')).orders[0]; return o.status === 'cancelled' && o.payment === 'refund_required'; }); });
  await check('orders: delivered order has an invoice and no cancel', async () => { await open('orders', 'id=TS-1038'); if (await has('[data-act="cancel-order"]')) return false; await $('a[href*="view=invoice"]').click(); return visible('.invoice'); });

  /* ---- account ---- */
  await check('profile: invalid email is rejected', async () => { await open('profile'); await $('[name="email"]').fill('nope'); await $('#profile-form .btn.primary').click(); return visible('.error-summary'); });
  await check('profile: add an address', async () => { await open('profile', 'tab=addresses'); const n = await page.locator('.address-grid > li').count(); await $('[data-act="edit-address"]:not([data-id])').click(); const d = 'dialog.modal[open] '; for (const [k, v] of [['label', 'Studio'], ['name', 'Maya Cohen'], ['phone', '+972 52 555 0188'], ['city', 'Haifa'], ['street', 'Port Street'], ['building', '3']]) await $(`${d}[name="${k}"]`).fill(v); await dialogSubmit(); await toast(''); return (await page.locator('.address-grid > li').count()) === n + 1; });
  await check('auth: three failed sign-ins are rate limited', async () => { await open('auth'); for (let i = 0; i < 3; i++) await $('#auth-form .btn.primary').click(); await page.waitForURL(/state=limited/); return $('#auth-form .btn.primary').isDisabled(); });
  await check('auth: forgot password gives a neutral confirmation', async () => { await open('auth', 'view=forgot'); await $('[name="email"]').fill('someone@example.com'); await $('#auth-form .btn.primary').click(); await page.waitForURL(/state=sent/); return visible('.auth-message'); });
  await check('auth: admin demo sign-in opens the dashboard', async () => { await open('auth'); await $('[name="email"]').fill('admin@tessel.example'); await $('[name="password"]').fill('demo-pass-1'); await $('#auth-form .btn.primary').click(); await page.waitForURL(/admin-dashboard/); return true; });

  /* ---- admin ---- */
  await reset();
  await check('dashboard: refund alert leads to the order', async () => { await open('admin-dashboard'); await $('.alert a').click(); await page.waitForURL(/id=TS-1042/); return visible('[data-act="refund"]'); });
  await check('orders: record refund', async () => { await $('[data-act="refund"]').click(); await dialogSubmit(); await toast(''); return !(await has('[data-act="refund"]')); });
  await check('orders: confirmed cash order advances to delivered and becomes paid', async () => { await open('admin-orders', 'id=TS-1046'); for (const s of ['processing', 'shipped', 'delivered']) await $(`[data-act="advance"][data-value="${s}"]`).click(); return db(() => { const o = JSON.parse(localStorage.getItem('tessel-final-db')).orders.find(i => i.id === 'TS-1046'); return o.status === 'delivered' && o.payment === 'paid'; }); });
  await check('orders: final status offers no further actions', async () => !(await has('[data-act="advance"], [data-act="admin-cancel"]')));
  await check('orders: delivery failed asks first', async () => { await open('admin-orders', 'id=TS-1044'); await $('[data-act="advance"][data-value="delivery_failed"]').click(); await dialogSubmit(); await toast(''); return db(() => JSON.parse(localStorage.getItem('tessel-final-db')).orders.find(i => i.id === 'TS-1044').payment === 'voided'); });
  await check('orders: status filter', async () => { await open('admin-orders'); await $('[data-act="order-filter"][data-value="cancelled"]').click(); return (await page.locator('.dl li').count()) === 2; });
  await check('products: add button opens the editor and validates', async () => { await open('admin-products'); await $('.add-btn').click(); await $('dialog.editor .editor-foot .btn.primary').click(); return visible('dialog.editor .error-summary'); });
  await check('products: a valid new product is saved', async () => { const d = 'dialog.editor '; await $(d + '[name="en"]').fill('Linen runner'); await $(d + '[name="category"]').selectOption('textiles'); await $(d + '[name="sku0"]').fill('TXT-RUN'); await $(d + '[name="price0"]').fill('95'); await $(d + '.editor-foot .btn.primary').click(); await toast(''); await $('#q').fill('TXT-RUN'); return (await page.locator('.plist > li').count()) === 1; });
  await check('products: archive needs confirmation', async () => { await $('.c-act .mob').click(); await $('#row-sheet [data-act="archive-product"]').click(); await dialogSubmit(); await toast(''); return db(() => JSON.parse(localStorage.getItem('tessel-final-db')).products.find(p => p.sku === 'TXT-RUN').status === 'archived'); });
  await check('products: brand in use cannot be deleted', async () => { await open('admin-products', 'dialog=brands'); return $('[data-act="delete-brand"][data-value="Mitbach"]').isDisabled(); });
  await check('categories: delete is blocked when in use', async () => { await open('admin-categories'); await $('[data-act="delete-category"][data-id="tableware"]').click(); await visible('dialog.modal[open]'); await dialogSubmit(); return has('[data-act="delete-category"][data-id="tableware"]'); });
  await check('categories: add then delete an unused category', async () => { await $('.add-btn').click(); await $('dialog.modal[open] [name="en"]').fill('Outdoor'); await dialogSubmit(); await toast(''); const n = await page.locator('.tree-row').count(); await page.locator('[data-act="delete-category"]').last().click(); await dialogSubmit(); await toast(''); return (await page.locator('.tree-row').count()) === n - 1; });
  await check('inventory: stock cannot go below zero', async () => { await open('admin-inventory'); await $('[data-act="adjust"][data-id="lamp:ink-s"]').click(); await $('[name="change"]').fill('-9'); await $('[name="note"]').fill('count'); await dialogSubmit(); return visible('dialog.modal[open] .error-summary'); });
  await check('inventory: adjustment is saved and appears in history', async () => { await $('[name="change"]').fill('+10'); await dialogSubmit(); await toast(''); await $('[data-act="history"][data-id="lamp:ink-s"]').click(); await visible('.history li'); const t = await text('.history li'); await page.keyboard.press('Escape'); return t.includes('+10') && t.includes('12'); });
  await check('customers: deactivate and reactivate', async () => { await open('admin-customers', 'id=c1'); await $('[data-act="toggle-customer"]').click(); await dialogSubmit(); await toast(''); if (await db(() => JSON.parse(localStorage.getItem('tessel-final-db')).customers[0].active)) return false; await $('[data-act="toggle-customer"]').click(); return db(() => JSON.parse(localStorage.getItem('tessel-final-db')).customers[0].active); });
  await check('coupons: invalid values are rejected', async () => { await open('admin-coupons', 'state=invalid'); return (await page.locator('dialog[open] .err:not([hidden])').count()) >= 3; });
  await check('coupons: create a coupon', async () => { await open('admin-coupons'); await $('.add-btn').click(); await $('dialog.modal[open] [name="code"]').fill('SPRING5'); await $('dialog.modal[open] [name="value"]').fill('5'); await dialogSubmit(); await toast(''); return page.locator('.coupon-code', { hasText: 'SPRING5' }).count().then(n => n === 1); });
  await check('settings: invalid tax rate is not saved', async () => { await open('admin-settings', 'section=tax'); await $('[name="taxRate"]').fill('150'); await $('#settings-form .btn.primary').click(); return visible('.error-summary'); });
  await check('settings: new delivery fee reaches the cart', async () => { await open('admin-settings', 'section=shipping'); await $('[name="deliveryFee"]').fill('45'); await $('[name="freeOver"]').fill('9000'); await $('#settings-form .btn.primary').click(); await toast(''); await open('cart'); return (await text('.side-panel .sum')).includes('45.00'); });
  await check('admin: More sheet reaches the other pages', async () => { await open('admin-dashboard'); await $('.admin .tabbar button').click(); await $('dialog[open] a[href*="admin-coupons"]').click(); await page.waitForURL(/admin-coupons/); return true; });

  /* ---- preferences, keyboard, motion ---- */
  await reset();
  await check('language switch changes direction and persists', async () => { await open('home'); await $('[data-target="prefs"]').click(); await $('#prefs a[lang="ar"]').click(); await page.waitForURL(/lang=ar/); await page.goto(base + 'pages/cart.html'); return page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'); });
  await check('theme switch persists', async () => { await $('[data-target="prefs"]').click(); await $('#prefs a[data-value="dark"]').click(); await page.waitForURL(/theme=dark/); await page.goto(base + 'pages/home.html'); const ok = await page.evaluate(() => document.documentElement.dataset.theme === 'dark'); await page.evaluate(() => localStorage.clear()); return ok; });
  await check('keyboard: first Tab is the skip link and it moves to content', async () => { await open('home'); await page.keyboard.press('Tab'); const skip = await page.evaluate(() => document.activeElement.matches('.skip')); await page.keyboard.press('Enter'); return skip && page.url().endsWith('#main'); });
  await check('keyboard: focus has a visible outline', async () => { await open('products'); for (let i = 0; i < 4; i++) await page.keyboard.press('Tab'); return page.evaluate(() => { const s = getComputedStyle(document.activeElement), p = getComputedStyle(document.activeElement.parentElement); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) >= 2) || p.outlineStyle !== 'none' || s.boxShadow !== 'none'; }); });
  await check('keyboard: dialog keeps focus inside', async () => { await open('admin-inventory'); await $('[data-act="adjust"]').focus(); await page.keyboard.press('Enter'); await visible('dialog[open]'); for (let i = 0; i < 12; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('dialog[open]'))))) return false; } await page.keyboard.press('Escape'); await page.waitForTimeout(80); return page.evaluate(() => document.activeElement.matches('[data-act="adjust"]')); });
  await check('reduced motion removes animation', async () => { await page.emulateMedia({ reducedMotion: 'reduce' }); await open('home'); await $('[data-target="prefs"]').click(); const r = await page.evaluate(() => { const s = getComputedStyle(document.querySelector('#prefs')); return s.animationName === 'none'; }); await page.emulateMedia({ reducedMotion: 'no-preference' }); return r; });
  await check('chart has a table view', async () => { await open('admin-dashboard'); await page.locator('#chart .link-btn').click(); return visible('#chart table'); });

  /* ---- hub and catalog ---- */
  await page.setViewportSize({ width: 1440, height: 900 });
  await check('hub: lists 16 page groups', async () => { await page.goto(base + 'index.html'); return (await page.locator('#list button').count()) === 16; });
  await check('hub: page, state, size, language and theme drive the preview', async () => { await $('#list [data-file="cart"]').click(); await page.selectOption('#view', '2'); await page.selectOption('#size', '768x1024'); await page.selectOption('#lang', 'he'); await page.selectOption('#theme', 'dark'); await page.waitForTimeout(700); const src = await $('#preview').getAttribute('src'); const inner = page.frameLocator('#preview'); await inner.locator('.empty').waitFor(); return /cart\.html\?state=empty&lang=he&theme=dark/.test(src) && (await $('#preview').evaluate(f => f.style.width)) === '768px'; });
  await check('catalog page renders and its dialog opens', async () => { await page.evaluate(() => localStorage.clear()); await page.goto(base + 'components.html?lang=en&theme=light'); await $('[data-act="demo-modal"]').click(); await visible('dialog.modal[open]'); return page.evaluate(() => [...document.images].every(i => i.complete && i.naturalWidth > 0 || i.loading === 'lazy')); });

  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  for (const e of ['pageerror', 'console']) page.removeAllListeners(e);
  page.setDefaultTimeout(30000);
  return { total: results.length, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok), errors: [...new Set(errors)] };
}
