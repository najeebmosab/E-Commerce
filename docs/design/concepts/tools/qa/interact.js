async (page) => {
  const results = [], errors = [];
  const h = e => errors.push(page.url() + ' ' + e.message);
  page.on('pageerror', h);
  const ok = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const c of ['a', 'b', 'c']) {
    const url = s => `http://127.0.0.1:4317/concept-${c}/${s}.html?lang=en&theme=light`;
    await page.goto(url('product'), { waitUntil: 'load' });
    await page.click('[data-color="rust"]');
    await page.click('[data-size="l"]');
    const add = page.locator('#options [data-add]');
    ok(`${c} out-of-stock variant disables add`, await add.isDisabled());
    ok(`${c} large price shown`, (await page.locator('#price').innerText()).includes('489.00'));
    await page.click('[data-color="ink"]');
    await page.click('[data-step="1"]'); await page.click('[data-step="1"]');
    ok(`${c} quantity capped at stock (1)`, (await page.locator('.stepper output').innerText()) === '1');
    await page.click('#options [data-add]');
    ok(`${c} add to cart shows toast`, await page.locator('.toast.show').isVisible());

    await page.goto(url('dashboard'), { waitUntil: 'load' });
    await page.click('[data-days="30"]');
    ok(`${c} chart 30 days`, (await page.locator('.chart-cols li').count()) === 30);
    await page.click('[data-days="7"]');
    await page.click('[data-table]');
    ok(`${c} chart table alternative`, (await page.locator('.chart-table tbody tr').count()) === 7);

    await page.goto(url('products'), { waitUntil: 'load' });
    const rows = page.locator('#list > *');
    ok(`${c} page 1 has 6 rows`, (await rows.count()) === 6);
    await page.click('[data-page="1"]');
    ok(`${c} page 2 has 3 rows`, (await rows.count()) === 3);
    await page.click('[data-status="draft"]');
    ok(`${c} draft filter`, (await rows.count()) === 1);
    await page.click('[data-status="all"]');
    await page.fill('#q', 'TBL-');
    ok(`${c} SKU search`, (await rows.count()) === 3);
    await page.fill('#q', 'zzzz');
    ok(`${c} empty state`, await page.locator('#empty').isVisible());
    await page.click('[data-clear]');
    ok(`${c} clear search restores`, (await rows.count()) === 6);
    await page.locator('#list [data-edit="lamp"]').last().click();
    ok(`${c} editor opens with 6 variants`, (await page.locator('dialog.editor[open] .variant-table tbody tr').count()) === 6);
    await page.screenshot({ path: `.playwright-output/editor-${c}.jpg`, type: 'jpeg', quality: 85 });
    await page.keyboard.press('Escape');
    ok(`${c} Escape closes editor`, (await page.locator('dialog[open]').count()) === 0);
    await page.locator('#list [data-archive="lamp"]').click();
    await page.click('dialog.confirm [value="archive"]');
    await page.click('[data-status="archived"]');
    ok(`${c} archive moves product`, (await rows.count()) === 2);

    await page.click('[data-theme-toggle]');
    ok(`${c} theme toggle`, (await page.getAttribute('html', 'data-theme')) === 'dark');
    await Promise.all([page.waitForURL(/lang=he/), page.selectOption('[data-lang]', 'he')]);
    await page.waitForLoadState('load');
    ok(`${c} language switch sets RTL, keeps theme`, (await page.getAttribute('html', 'dir')) === 'rtl' && (await page.getAttribute('html', 'data-theme')) === 'dark');
    await page.goto(`http://127.0.0.1:4317/concept-${c}/home.html`, { waitUntil: 'load' });
    ok(`${c} preference persists without URL params`, (await page.getAttribute('html', 'lang')) === 'he');
    await page.evaluate(() => localStorage.clear());
  }

  // text contrast against the nearest solid background (images and gradients are not evaluated)
  const contrast = [];
  for (const c of ['a', 'b', 'c']) for (const s of ['home', 'product', 'dashboard', 'products']) for (const theme of ['light', 'dark']) {
    await page.goto(`http://127.0.0.1:4317/concept-${c}/${s}.html?lang=en&theme=${theme}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(450);
    const found = await page.evaluate(() => {
      const parse = v => { const m = v.match(/[\d.]+/g); if (!m) return null; return { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] }; };
      const lum = c => { const f = x => { x /= 255; return x <= .03928 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
      const out = []; let n = 0;
      const walker = document.createTreeWalker(document.getElementById('app'), NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent.trim();
        const el = walker.currentNode.parentElement;
        if (!text || el.closest('.sr-only, .skip, .chart-tip, option, [disabled]')) continue;
        const box = el.getBoundingClientRect();
        if (box.width < 2) continue;
        const cs = getComputedStyle(el);
        let bg = null, p = el;
        while (p) { const b = parse(getComputedStyle(p).backgroundColor); if (b && b.a > .9) { bg = b; break; } p = p.parentElement; }
        // the spine colour in concept C is painted by a gradient on the shell
        if (el.closest('.spine') && !el.closest('[aria-current], b')) bg = parse(getComputedStyle(el.closest('.spine')).color) && (document.documentElement.dataset.theme === 'dark' ? { r: 14, g: 61, b: 44 } : { r: 15, g: 92, b: 67 });
        const fg = parse(cs.color);
        if (!bg || !fg) continue;
        n++;
        const [hi, lo] = [lum(fg), lum(bg)].sort((a, b) => b - a);
        const ratio = (hi + .05) / (lo + .05);
        const size = parseFloat(cs.fontSize), large = size >= 24 || (size >= 18.66 && +cs.fontWeight >= 700);
        if (ratio < (large ? 3 : 4.5)) out.push(`${ratio.toFixed(2)} "${text.slice(0, 30)}" ${el.tagName}.${el.className}`);
      }
      return { n, out };
    });
    contrast.push({ page: `${c}/${s}/${theme}`, checked: found.n, failures: [...new Set(found.out)].slice(0, 6), count: found.out.length });
  }
  page.off('pageerror', h);
  return {
    passed: results.filter(r => r.startsWith('PASS')).length, total: results.length, failed: results.filter(r => r.startsWith('FAIL')), errors,
    contrastChecked: contrast.reduce((a, x) => a + x.checked, 0), contrastFailures: contrast.filter(x => x.count),
  };
}
