// Captures the screenshot set into docs/design/final/screenshots/ and writes nothing else.
// Run with Playwright MCP while tools/serve.mjs serves port 4318.
async (page) => {
  const base = 'http://127.0.0.1:4318/pages/';
  const out = 'C:/Dev/e-ecommerc/docs/design/final/screenshots/';
  const errors = [];
  page.removeAllListeners('pageerror');
  page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
  const groups = [
    ['s01-home', 'home'], ['s02-products', 'products'], ['s03-product', 'product'], ['s04-cart', 'cart'],
    ['s05-checkout', 'checkout'], ['s06-orders', 'orders'], ['s07-profile', 'profile'], ['s08-auth', 'auth'],
    ['a01-dashboard', 'admin-dashboard'], ['a02-products', 'admin-products'], ['a03-categories', 'admin-categories'], ['a04-inventory', 'admin-inventory'],
    ['a05-orders', 'admin-orders'], ['a06-customers', 'admin-customers'], ['a07-coupons', 'admin-coupons'], ['a08-settings', 'admin-settings'],
  ];
  // [folder, file name, page, query, width, language, theme]
  const shots = [];
  for (const [name, p] of groups) {
    shots.push(['desktop-1440', name, p, '', 1440, 'en', 'light']);
    shots.push(['mobile-390', name, p, '', 390, 'en', 'light']);
  }
  const complex = [['product', 's03-product', ''], ['checkout', 's05-checkout', 'step=review'], ['admin-dashboard', 'a01-dashboard', ''], ['admin-products', 'a02-products', ''], ['admin-orders', 'a05-order-detail', 'id=TS-1042']];
  for (const [p, name, q] of complex) for (const w of [320, 768]) shots.push([`width-${w}`, name, p, q, w, 'en', 'light']);
  for (const [name, p, q] of [['s01-home', 'home', ''], ['s03-product', 'product', ''], ['s05-checkout', 'checkout', ''], ['a01-dashboard', 'admin-dashboard', ''], ['a02-products', 'admin-products', ''], ['a05-order-detail', 'admin-orders', 'id=TS-1045']]) {
    shots.push(['rtl', `${name}-ar-390`, p, q, 390, 'ar', 'light']);
    shots.push(['rtl', `${name}-he-390`, p, q, 390, 'he', 'light']);
  }
  shots.push(['rtl', 's02-products-ar-1440', 'products', '', 1440, 'ar', 'light']);
  shots.push(['rtl', 'a04-inventory-he-1440', 'admin-inventory', '', 1440, 'he', 'light']);
  for (const [name, p, q] of [['s01-home', 'home', ''], ['s02-products', 'products', ''], ['s04-cart', 'cart', ''], ['a01-dashboard', 'admin-dashboard', ''], ['a02-products', 'admin-products', '']]) shots.push(['dark', `${name}-390`, p, q, 390, 'en', 'dark']);
  shots.push(['dark', 's01-home-1440', 'home', '', 1440, 'en', 'dark']);
  shots.push(['dark', 'a05-order-detail-1440', 'admin-orders', 'id=TS-1042', 1440, 'en', 'dark']);
  const states = [
    ['products-no-results', 'products', 'state=empty'], ['product-sold-out', 'product', 'state=soldout'], ['cart-issues', 'cart', 'state=issues'], ['cart-empty', 'cart', 'state=empty'],
    ['checkout-sandbox-payment', 'checkout', 'state=payment'], ['checkout-payment-failed', 'checkout', 'state=failed'], ['checkout-confirmation', 'checkout', 'state=success'],
    ['order-cancel-dialog', 'orders', 'id=TS-1045&dialog=cancel'], ['order-invoice', 'orders', 'id=TS-1038&view=invoice'], ['profile-validation', 'profile', 'state=invalid'], ['auth-deactivated', 'auth', 'state=deactivated'],
    ['admin-product-editor', 'admin-products', 'editor=lamp'], ['admin-product-validation', 'admin-products', 'state=invalid'], ['admin-category-blocked', 'admin-categories', 'dialog=blocked'],
    ['admin-adjust-stock', 'admin-inventory', 'dialog=adjust'], ['admin-stock-history', 'admin-inventory', 'dialog=history'], ['admin-delivery-failed-dialog', 'admin-orders', 'id=TS-1044&dialog=failed'],
    ['admin-deactivate-customer', 'admin-customers', 'id=c1&dialog=deactivate'], ['admin-coupon-validation', 'admin-coupons', 'state=invalid'], ['admin-settings-validation', 'admin-settings', 'section=tax&state=invalid'],
    ['loading-dashboard', 'admin-dashboard', 'state=loading'], ['error-products', 'products', 'state=error'],
  ];
  for (const [name, p, q] of states) shots.push(['states', name, p, q, 390, 'en', 'light']);

  for (const [folder, name, p, q, w, lang, theme] of shots) {
    await page.setViewportSize({ width: w, height: w >= 1000 ? 900 : w >= 700 ? 1024 : 844 });
    const url = `${base}${p}.html?${q}&lang=${lang}&theme=${theme}`;
    await page.goto(url, { waitUntil: 'load' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => { i.loading = 'eager'; return i.decode().catch(() => {}); })); });
    await page.waitForTimeout(320);
    const dialog = await page.$('dialog[open]');
    // fixed bars would be painted mid-page in a full-page capture, so grow the window instead
    if (!dialog) {
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: w, height: Math.min(Math.max(height, w >= 1000 ? 900 : 844), 6000) });
      await page.waitForTimeout(150);
    }
    await page.screenshot({ path: `${out}${folder}/${name}.png`, animations: 'disabled' });
  }
  page.removeAllListeners('pageerror');
  return { count: shots.length, errors, files: shots.map(s => `${s[0]}/${s[1]}.png`) };
}
