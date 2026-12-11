// Captures the refined screenshots and the before/after comparisons.
// Run with Playwright MCP while ../tools/serve.mjs serves port 4317.
async (page) => {
  const root = 'docs/design/concepts/concept-b-refined/screenshots';
  const server = 'http://127.0.0.1:4317';
  const screens = ['home', 'product', 'dashboard', 'products'];
  const titles = { home: 'Storefront home', product: 'Product details', dashboard: 'Admin dashboard', products: 'Product management' };
  const heightFor = w => w > 3000 ? 2160 : w > 1800 ? 1080 : w > 1000 ? 900 : w > 700 ? 1024 : 844;
  const errors = [], broken = [];
  page.removeAllListeners('pageerror');
  page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));

  const open = async (folder, s, w, theme, lang, extra = '') => {
    await page.setViewportSize({ width: w, height: heightFor(w) });
    await page.goto(`${server}/${folder}/${s}.html?lang=${lang}&theme=${theme}${extra}`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    broken.push(...await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src)));
    await page.waitForTimeout(300);
  };
  const full = async (w, path) => {
    // below the desktop breakpoint, grow the viewport to the page so fixed bars sit at the end, not mid-page
    if (w < 1000) { const h = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: w, height: h }); await page.waitForTimeout(250); }
    return page.screenshot({ path, fullPage: true, type: 'jpeg', quality: 85 });
  };

  const shots = [];
  const shoot = async (s, w, theme, lang) => {
    const path = `${root}/refined/${s}--${w}--${theme}--${lang}.jpg`;
    await open('concept-b-refined', s, w, theme, lang);
    await full(w, path);
    shots.push(path);
  };
  for (const s of screens) for (const w of [320, 390, 430, 768, 1024, 1440, 1920, 3840]) await shoot(s, w, 'light', 'en');
  for (const s of screens) for (const lang of ['ar', 'he']) await shoot(s, 390, 'light', lang);
  for (const s of screens) for (const w of [390, 1440]) await shoot(s, w, 'dark', 'en');

  // extra: what a phone shows before any scrolling, and the phone-only layers
  const extras = [];
  const fold = async (name) => { const path = `${root}/phone/${name}.jpg`; await page.screenshot({ path, type: 'jpeg', quality: 88 }); extras.push(path); };
  for (const s of screens) for (const [theme, lang] of [['light', 'en'], ['light', 'ar'], ['light', 'he'], ['dark', 'en']]) {
    await open('concept-b-refined', s, 390, theme, lang);
    await fold(`first-screen-${s}--${theme}--${lang}`);
  }
  await open('concept-b-refined', 'home', 390, 'light', 'en');
  await page.locator('.tabbar [data-open="cats"]').click(); await page.waitForTimeout(400); await fold('sheet-categories');
  await open('concept-b-refined', 'home', 390, 'light', 'en');
  await page.locator('.s-tools [data-open="prefs"]').click(); await page.waitForTimeout(400); await fold('sheet-language-theme');
  await open('concept-b-refined', 'dashboard', 390, 'light', 'en');
  await page.locator('.tabbar [data-open="more"]').click(); await page.waitForTimeout(400); await fold('sheet-admin-more');
  await open('concept-b-refined', 'products', 390, 'light', 'en');
  await page.locator('[data-actions="lamp"]').click(); await page.waitForTimeout(400); await fold('sheet-product-actions');
  await page.locator('#row-menu [data-archive]').click(); await page.waitForTimeout(400); await fold('dialog-archive');
  await open('concept-b-refined', 'products', 390, 'light', 'en', '&editor=lamp'); await fold('editor-top');
  await page.locator('.editor-body').evaluate(e => e.scrollTo(0, 99999)); await page.waitForTimeout(200); await fold('editor-variants');
  await open('concept-b-refined', 'product', 390, 'light', 'en');
  await page.evaluate(() => scrollTo(0, 900)); await page.waitForTimeout(600); await fold('product-scrolled');

  // before / after, captured the same way at the same size
  const uri = buf => 'data:image/jpeg;base64,' + buf.toString('base64');
  const compare = [];
  for (const w of [1440, 390]) for (const s of screens) {
    const pair = [];
    for (const folder of ['concept-b', 'concept-b-refined']) {
      await open(folder, s, w, 'light', 'en');
      const first = await page.screenshot({ type: 'jpeg', quality: 88 });
      const whole = await full(w);
      pair.push({ first, whole });
    }
    const col = w === 390 ? 390 : 720;
    await page.setViewportSize({ width: col * 2 + 96, height: 900 });
    await page.goto(`${server}/concept-b-refined/screenshots/blank`, { waitUntil: 'load' });
    await page.setContent(`<!doctype html><style>
      body{margin:0;padding:32px;background:#22242c;color:#fff;font:16px/1.4 system-ui,sans-serif}
      h1{font-size:22px;margin:0 0 4px} p{margin:0 0 20px;color:#c5c8d4}
      .g{display:grid;grid-template-columns:${col}px ${col}px;gap:20px 32px;align-items:start}
      h2{font-size:18px;margin:0;padding:8px 12px;border-radius:6px;background:#4a4d5a}
      h2.after{background:#2436c4} img{width:${col}px;display:block;border-radius:4px}
      h3{grid-column:1/-1;font-size:15px;margin:12px 0 0;color:#c5c8d4;font-weight:600}
    </style><h1>${titles[s]}, ${w} px</h1><p>Same mock data, English, light theme.</p>
    <div class="g"><h2>Before: Concept B</h2><h2 class="after">After: Concept B Refined</h2>
      <h3>First screen</h3><img src="${uri(pair[0].first)}"><img src="${uri(pair[1].first)}">
      <h3>Full page</h3><img src="${uri(pair[0].whole)}"><img src="${uri(pair[1].whole)}"></div>`);
    await page.evaluate(() => Promise.all([...document.images].map(i => i.decode())));
    const path = `${root}/compare/${s}--${w}--before-after.jpg`;
    await page.screenshot({ path, fullPage: true, type: 'jpeg', quality: 85 });
    compare.push(path);
  }
  page.removeAllListeners('pageerror');
  return { refined: shots.length, extras: extras.length, compare: compare.length, errors, broken: [...new Set(broken)] };
}
