// Layout, target-size, contrast and loading checks for Concept B Refined.
// Run with Playwright MCP (browser_run_code_unsafe, filename) while ../tools/serve.mjs serves port 4317.
async (page) => {
  const base = 'http://127.0.0.1:4317/concept-b-refined/';
  const screens = ['home', 'product', 'dashboard', 'products'];
  const widths = [320, 390, 430, 768, 1024, 1440, 1920, 3840];
  const errors = [];
  page.removeAllListeners('pageerror');
  page.removeAllListeners('console');
  page.removeAllListeners('request');
  page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url() + ' ' + m.text()); });
  const external = new Set();
  page.on('request', r => { const u = r.url(); if (!u.startsWith('http://127.0.0.1:4317') && !u.startsWith('data:')) external.add(u); });
  const heightFor = w => w > 3000 ? 2160 : w > 1800 ? 1080 : w > 1000 ? 900 : w > 700 ? 1024 : 844;
  const load = async (s, lang, theme) => {
    await page.goto(`${base}${s}.html?lang=${lang}&theme=${theme}`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  };

  const layout = () => page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { overflow: document.documentElement.scrollWidth - vw, outside: [], clipped: [], broken: [] };
    const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' "' + (e.textContent || '').trim().slice(0, 24) + '"';
    const scroller = e => { for (let p = e.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if ((o === 'auto' || o === 'scroll' || o === 'hidden') && p !== document.body) return true; } return false; };
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('dialog:not([open]), .sr-only, .skip, .toast, svg')) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden') continue;
      if ((r.right > vw + 1 || r.left < -1) && !scroller(e)) out.outside.push(name(e));
      const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (hasText && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.clipped.push(name(e));
    }
    out.broken = [...document.images].filter(i => !i.naturalWidth).map(i => i.src);
    return out;
  });

  const targets = () => page.evaluate(() => {
    const small = [];
    let total = 0;
    for (const e of document.querySelectorAll('a[href], button, input, select, summary')) {
      if (e.closest('dialog:not([open]), .skip, .sr-only')) continue;
      // when a dialog is open only its own controls are reachable
      const modal = document.querySelector('dialog[open]');
      if (modal && !modal.contains(e)) continue;
      let r = e.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue;
      // stretched links: the whole card or row is the target
      if (e.matches('.card h3 a')) r = e.closest('.card').getBoundingClientRect();
      if (e.matches('.c-name button') && getComputedStyle(e, '::after').content !== 'none') r = e.closest('li').getBoundingClientRect();
      // inputs wrapped in a styled search field: the field is the target
      if (e.matches('input[type=search]')) r = e.parentElement.getBoundingClientRect();
      total++;
      if (r.width < 43.5 || r.height < 43.5) small.push(`${e.tagName.toLowerCase()}.${e.className} "${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 24)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return { total, small };
  });

  const contrast = () => page.evaluate(() => {
    const parse = c => { const m = c.match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] } : null; };
    const lum = ({ r, g, b }) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const bgOf = e => { for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p); const c = parse(cs.backgroundColor); if (c && c.a > .95) return c; if (cs.backgroundImage !== 'none') return null; } return parse(getComputedStyle(document.body).backgroundColor); };
    const fail = [];
    let checked = 0, skipped = 0;
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('dialog:not([open]), .sr-only, .skip, .toast, svg, :disabled, option')) continue;
      const modal = document.querySelector('dialog[open]');
      if (modal && !modal.contains(e)) continue;
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || e.closest('.p-bar:not(.scrolled) .title, .chart-tip')) continue;
      const bg = bgOf(e), fg = parse(cs.color);
      if (!bg || !fg) { skipped++; continue; }
      checked++;
      const a = lum(fg), b = lum(bg);
      const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5)) fail.push(`${e.tagName.toLowerCase()}.${e.className} "${e.textContent.trim().slice(0, 24)}" ${ratio.toFixed(2)}`);
    }
    return { checked, skipped, fail };
  });

  const report = { combos: 0, layoutProblems: [], targetPages: [], contrast: { checked: 0, skippedOnImagery: 0, fail: new Set() }, landscape: [], textResize: [], smallText: [] };

  // 1. every screen x width x language x theme
  for (const s of screens) for (const lang of ['en', 'ar', 'he']) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(s, lang, theme);
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: heightFor(w) });
      // the product gallery changes shape at the desktop breakpoint
      await page.waitForTimeout(60);
      const r = await layout();
      report.combos++;
      if (r.overflow > 1 || r.outside.length || r.clipped.length || r.broken.length) report.layoutProblems.push({ at: `${s}/${lang}/${theme}@${w}`, overflow: r.overflow, outside: r.outside.slice(0, 4), clipped: r.clipped.slice(0, 4), broken: r.broken.slice(0, 2) });
    }
  }

  // 2. touch targets on phones
  for (const s of screens) for (const w of [320, 390, 430]) {
    await page.setViewportSize({ width: w, height: 844 });
    await load(s, 'en', 'light');
    const r = await targets();
    report.targetPages.push({ at: `${s}@${w}`, controls: r.total, under44: r.small });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${base}products.html?lang=en&theme=light&editor=lamp`, { waitUntil: 'networkidle' });
  const ed = await targets();
  report.targetPages.push({ at: 'editor@390', controls: ed.total, under44: ed.small });

  // 3. contrast of text on solid backgrounds
  for (const s of screens) for (const lang of ['en', 'ar']) for (const theme of ['light', 'dark']) for (const w of [390, 1440]) {
    await page.setViewportSize({ width: w, height: heightFor(w) });
    await load(s, lang, theme);
    const r = await contrast();
    report.contrast.checked += r.checked;
    report.contrast.skippedOnImagery += r.skipped;
    r.fail.forEach(f => report.contrast.fail.add(`${theme} ${s}@${w}: ${f}`));
  }
  report.contrast.fail = [...report.contrast.fail].slice(0, 30);

  // 4. phones in landscape
  for (const s of screens) for (const [w, h] of [[844, 390], [667, 375]]) {
    await page.setViewportSize({ width: w, height: h });
    await load(s, 'en', 'light');
    const r = await layout();
    report.landscape.push({ at: `${s}@${w}x${h}`, ok: r.overflow <= 1 && !r.outside.length && !r.clipped.length });
  }

  // 5. browser text size at 200%
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.enable');
  for (const s of screens) for (const [w, h] of [[1280, 800], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await load(s, 'en', 'light');
    await page.waitForTimeout(100);
    const r = await layout();
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16 } });
    report.textResize.push({ at: `${s}@${w}`, overflow: r.overflow, outside: r.outside.slice(0, 3), clipped: r.clipped.slice(0, 3) });
  }

  // 6. smallest rendered text on phones
  for (const s of screens) {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(s, 'en', 'light');
    report.smallText.push(await page.evaluate(name => {
      const sizes = [...document.querySelectorAll('body *')].filter(e => !e.closest('dialog, .sr-only, .skip, svg') && e.getBoundingClientRect().width && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())).map(e => parseFloat(getComputedStyle(e).fontSize));
      return { screen: name, textElements: sizes.length, under14px: sizes.filter(v => v < 14).length, under12px: sizes.filter(v => v < 12).length };
    }, s));
  }

  report.errors = errors;
  report.externalRequests = [...external];
  page.removeAllListeners('pageerror'); page.removeAllListeners('console'); page.removeAllListeners('request');
  return report;
}
