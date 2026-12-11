// Interaction, keyboard and focus checks for Concept B Refined.
// Run with Playwright MCP while ../tools/serve.mjs serves port 4317.
async (page) => {
  const base = 'http://127.0.0.1:4317/concept-b-refined/';
  const errors = [], results = [];
  page.removeAllListeners('pageerror'); page.removeAllListeners('console');
  page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url() + ' ' + m.text()); });
  const check = (name, ok, detail = '') => results.push({ name, ok: !!ok, ...(ok ? {} : { detail: String(detail) }) });
  const go = async (s, q = 'lang=en&theme=light') => { await page.goto(`${base}${s}.html?${q}`, { waitUntil: 'networkidle' }); await page.evaluate(() => document.fonts.ready); };
  const wait = (ms = 350) => page.waitForTimeout(ms);
  const text = sel => page.locator(sel).first().innerText();
  const count = sel => page.locator(sel).count();
  const openDialogs = () => count('dialog[open]');

  await page.setViewportSize({ width: 390, height: 844 });

  /* storefront home */
  await go('home');
  check('Home: price visible on first phone screen', await page.locator('.still-tag.lamp').evaluate(e => e.getBoundingClientRect().bottom < innerHeight));
  check('Home: four-item bottom navigation', await count('.store .tabbar > *') === 4);
  await page.locator('.tabbar [data-open="cats"]').click(); await wait();
  check('Home: categories sheet opens', await openDialogs() === 1);
  await page.keyboard.press('Escape'); await wait();
  check('Home: Escape closes sheet', await openDialogs() === 0);
  check('Home: focus returns to the Categories button', await page.evaluate(() => document.activeElement?.dataset.open === 'cats'));
  await page.locator('.tabbar [data-open="cats"]').click(); await wait();
  await page.mouse.click(195, 40); await wait();
  check('Home: tap outside closes sheet', await openDialogs() === 0);
  await page.locator('.card .quick:not([disabled])').first().click(); await wait(150);
  check('Home: add to cart updates the badge', await text('.tabbar [data-cart-count]') === '3');
  check('Home: out-of-stock add button is disabled', await count('.card .quick:disabled') === 1);

  /* language and theme */
  await go('home');
  await page.locator('.s-tools [data-open="prefs"]').click(); await wait();
  await page.locator('#prefs a[data-value="ar"]').click(); await page.waitForLoadState('networkidle');
  check('Prefs: switch to Arabic sets rtl', await page.evaluate(() => document.documentElement.dir === 'rtl' && document.documentElement.lang === 'ar'));
  await page.locator('.s-tools [data-open="prefs"]').click(); await wait();
  await page.locator('#prefs a[data-value="he"]').click(); await page.waitForLoadState('networkidle');
  check('Prefs: switch to Hebrew', await page.evaluate(() => document.documentElement.lang === 'he'));
  await page.locator('.s-tools [data-open="prefs"]').click(); await wait();
  await page.locator('#prefs a[data-value="dark"]').click(); await page.waitForLoadState('networkidle');
  check('Prefs: switch to dark keeps language', await page.evaluate(() => document.documentElement.dataset.theme === 'dark' && document.documentElement.lang === 'he'));
  check('Prefs: links carry the choice to the next page', await page.locator('.still-tag.lamp').getAttribute('href').then(h => h.includes('lang=he') && h.includes('theme=dark')));
  await page.evaluate(() => localStorage.clear());

  /* product page */
  await go('product');
  const fold = await page.evaluate(() => ['h1', '.price', '.swatches', '.sizes'].map(s => document.querySelector(s).getBoundingClientRect().bottom < innerHeight - 70));
  check('Product: name, price, color and size above the purchase bar', fold.every(Boolean), fold);
  check('Product: price not repeated while the main price is visible', await page.locator('#buybar .amount').evaluate(e => getComputedStyle(e).display === 'none'));
  await page.evaluate(() => scrollTo(0, 900)); await wait(500);
  check('Product: price appears in the bar after scrolling past it', await page.locator('#buybar .amount').evaluate(e => getComputedStyle(e).display !== 'none'));
  await page.evaluate(() => scrollTo(0, 0)); await wait();
  await page.locator('[data-size="l"]').click(); await wait(150);
  check('Product: large size updates price', (await text('.price')).includes('489'));
  await page.locator('#buybar [data-step="1"]').click(); await wait(100);
  await page.locator('#buybar [data-step="1"]').click(); await wait(100);
  check('Product: quantity increases', await text('#buybar output') === '3');
  await page.locator('#buybar [data-add]').click(); await wait(150);
  check('Product: add to cart confirms', await page.locator('.toast.show').count() === 1);
  await page.locator('[data-color="rust"]').click(); await wait(150);
  check('Product: unavailable variant disables purchase', await page.locator('#buybar [data-add]').isDisabled());
  check('Product: color change swaps the image', await page.locator('.track img').first().getAttribute('src').then(s => s.includes('lamp-rust')));
  await page.locator('[data-color="chalk"]').click(); await wait(150);
  await page.locator('[data-slide="2"]').click(); await wait(900);
  check('Product: dot jumps to third image', (await text('.count')).startsWith('3'));
  await page.locator('.track').evaluate(e => e.scrollTo({ left: 0 })); await wait(500);
  check('Product: scrolling the gallery updates the indicator', (await text('.count')).startsWith('1'));
  check('Product: gallery snaps', await page.locator('.track').evaluate(e => getComputedStyle(e).scrollSnapType.includes('mandatory')));
  // real touch events, in a context that reports a touch screen
  const touch = await page.context().browser().newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const phone = await touch.newPage();
  phone.on('pageerror', e => errors.push(phone.url() + ' ' + e.message));
  for (const [lang, dir] of [['en', -1], ['ar', 1]]) {
    await phone.goto(`${base}product.html?lang=${lang}&theme=light`, { waitUntil: 'networkidle' });
    const cdp = await touch.newCDPSession(phone);
    const box = await phone.locator('.track').boundingBox();
    const y = Math.round(box.y + box.height / 2);
    let x = Math.round(box.x + box.width / 2 - dir * 130);
    const send = (type, px) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] });
    await send('touchStart', x);
    for (let i = 0; i < 10; i++) { x += dir * 26; await send('touchMove', x); await phone.waitForTimeout(16); }
    await send('touchEnd', x);
    await phone.waitForTimeout(900);
    const shown = await phone.locator('.count').innerText();
    check(`Product (${lang}): touch swipe moves to the next image`, shown.startsWith('2'), shown);
  }
  await touch.close();

  await go('product', 'lang=ar&theme=light');
  await page.locator('[data-slide="1"]').click(); await wait(900);
  check('Product (Arabic): gallery moves in rtl', (await text('.count')).startsWith('2'), await text('.count'));

  /* admin navigation */
  await go('dashboard');
  check('Admin: five-item bottom navigation', await count('.admin .tabbar > *') === 5);
  await page.locator('.tabbar [data-open="more"]').click(); await wait();
  check('Admin: More sheet lists the remaining sections', await count('#more li') === 5);
  await page.keyboard.press('Escape'); await wait();
  await page.locator('[data-days="30"]').click(); await wait(150);
  check('Dashboard: 30-day chart', await count('.chart-cols li') === 30);
  await page.locator('[data-table]').click(); await wait(150);
  check('Dashboard: table alternative', await count('.chart-table tbody tr') === 30);
  check('Dashboard: low-stock images match the variant colour', await page.evaluate(() => [...document.querySelectorAll('.low-list li')].filter(li => /Rust|Ink/.test(li.textContent)).every(li => { const src = li.querySelector('img').src; return /Rust/.test(li.textContent) ? src.includes('lamp-rust') : src.includes('lamp-ink'); })));

  /* product management */
  await go('products');
  check('Products: first row in the top third of the screen', await page.locator('.plist li').first().evaluate(e => e.getBoundingClientRect().top < innerHeight / 3));
  check('Products: phone row shows category and labelled stock', await page.locator('.plist li').first().innerText().then(t => t.includes('Lighting') && t.includes('in stock')));
  await page.locator('#q').fill('mug'); await wait(150);
  check('Products: search filters', await count('.plist li') === 1);
  await page.locator('#q').fill('zzz'); await wait(150);
  check('Products: empty state', await page.locator('#empty').isVisible());
  await page.locator('[data-clear]').click(); await wait(150);
  check('Products: clear search restores list', await count('.plist li') === 6);
  await page.locator('[data-page="1"]').click(); await wait(150);
  check('Products: next page', await count('.plist li') === 3);
  await page.locator('[data-status="draft"]').click(); await wait(150);
  check('Products: status filter', await count('.plist li') === 1);
  await page.locator('[data-status="all"]').click(); await wait(150);
  await page.locator('[data-actions="carafe"]').click(); await wait();
  check('Products: row actions sheet', await page.locator('#row-actions[open]').count() === 1);
  await page.locator('#row-menu [data-archive]').click(); await wait();
  check('Products: archive asks for confirmation', await page.locator('dialog.confirm[open]').count() === 1 && await openDialogs() === 1);
  await page.locator('dialog.confirm button[value="archive"]').click(); await wait();
  check('Products: archived status shown', await page.locator('[data-row="carafe"] .chip.archived').count() === 1);
  await page.locator('[data-actions="carafe"]').click(); await wait();
  check('Products: archived item offers no second archive', await count('#row-menu [data-archive]') === 0);
  await page.keyboard.press('Escape'); await wait();
  await page.locator('[data-row="lamp"]').click({ position: { x: 40, y: 60 } }); await wait();
  check('Products: tapping a row opens the editor', await page.locator('dialog.editor[open]').count() === 1);
  const ed = await page.locator('dialog.editor').boundingBox();
  check('Editor: full screen on phones', ed.width === 390 && ed.height >= 840, JSON.stringify(ed));
  check('Editor: save button visible without scrolling', await page.locator('.editor-foot button[value="save"]').evaluate(e => e.getBoundingClientRect().bottom <= innerHeight));
  check('Editor: variant cells are labelled', await page.locator('.variant-table td[data-label="SKU"]').count() === 6);
  await page.locator('.editor-foot button[value="save"]').click(); await wait();
  check('Editor: save closes and confirms', await openDialogs() === 0 && await page.locator('.toast.show').count() === 1);
  await page.locator('.fab').click(); await wait();
  check('Products: floating button opens a new product', (await text('dialog.editor h2')) === 'New product');
  await page.keyboard.press('Escape'); await wait();

  /* keyboard and focus visibility: tab through and require a visible indicator */
  for (const [s, w] of [['home', 390], ['product', 390], ['dashboard', 390], ['products', 390], ['home', 1440], ['products', 1440]]) {
    await page.setViewportSize({ width: w, height: 900 });
    await go(s);
    const seen = new Set(), invisible = [];
    for (let i = 0; i < 45; i++) {
      await page.keyboard.press('Tab');
      const f = await page.evaluate(() => {
        const e = document.activeElement;
        if (!e || e === document.body) return null;
        const has = el => { const c = getComputedStyle(el); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 2; };
        const r = e.getBoundingClientRect();
        const card = e.closest('.card'), field = e.closest('.s-search, .search');
        return { id: e.tagName + '.' + e.className + ' ' + (e.getAttribute('aria-label') || e.textContent).trim().slice(0, 20), ok: has(e) || (card && has(card.querySelector('.stage'))) || (field && has(field)), onScreen: r.bottom > 0 && r.top < innerHeight };
      });
      if (!f) continue;
      seen.add(f.id);
      if (!f.ok) invisible.push(f.id);
    }
    check(`Keyboard ${s}@${w}: ${seen.size} stops, all with a visible focus indicator`, seen.size > 5 && !invisible.length, invisible.slice(0, 4).join(' | '));
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await go('home');
  await page.keyboard.press('Tab');
  check('Keyboard: first stop is the skip link', await page.evaluate(() => document.activeElement.classList.contains('skip')));

  /* reduced motion */
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await go('home');
  await page.locator('.tabbar [data-open="cats"]').click();
  check('Reduced motion: sheet animation disabled', await page.locator('#cats').evaluate(e => getComputedStyle(e).animationName === 'none'));
  await page.emulateMedia({ reducedMotion: null });

  /* every image has alt, every control has a name */
  for (const s of ['home', 'product', 'dashboard', 'products']) {
    await go(s);
    const r = await page.evaluate(() => ({
      noAlt: [...document.images].filter(i => !i.hasAttribute('alt')).length,
      unnamed: [...document.querySelectorAll('a[href], button, input, select')].filter(e => !e.closest('dialog:not([open])') && !(e.getAttribute('aria-label') || e.textContent.trim() || e.labels?.length || e.querySelector('img[alt]:not([alt=""])'))).map(e => e.outerHTML.slice(0, 80)),
      h1: document.querySelectorAll('h1').length,
    }));
    check(`Names ${s}: images have alt, controls are named, one h1`, !r.noAlt && !r.unnamed.length && r.h1 === 1, JSON.stringify(r));
  }

  page.removeAllListeners('pageerror'); page.removeAllListeners('console');
  return { total: results.length, passed: results.filter(r => r.ok).length, failed: results.filter(r => !r.ok), errors };
}
