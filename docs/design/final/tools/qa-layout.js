// Layout checks: 16 page groups x 3 languages x 2 themes x 8 widths, plus landscape and 200% text.
// Run with Playwright MCP (browser_run_code_unsafe, filename) while tools/serve.mjs serves port 4318.
async (page) => {
  const base = 'http://127.0.0.1:4318/';
  const errors = [], external = new Set();
  for (const e of ['pageerror', 'console', 'request']) page.removeAllListeners(e);
  page.on('pageerror', e => errors.push(page.url() + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url() + ' ' + m.text()); });
  page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !u.startsWith('data:') && !u.startsWith('about:')) external.add(u); });
  await page.goto(base + 'index.html');
  const pages = await page.evaluate(() => PAGE_GROUPS.flatMap(g => g[1]).map(p => p[1]));
  const widths = [320, 390, 430, 768, 1024, 1440, 1920, 3840];
  const heightFor = w => w > 3000 ? 2160 : w > 1800 ? 1080 : w > 1000 ? 900 : w > 700 ? 1024 : 844;
  const load = async (p, lang, theme) => {
    await page.goto(`${base}pages/${p}.html?lang=${lang}&theme=${theme}`, { waitUntil: 'load' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  };
  const layout = () => page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const out = { overflow: document.documentElement.scrollWidth - vw, outside: [], clipped: [], broken: [] };
    const name = e => e.tagName.toLowerCase() + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).join('.') : '') + ' "' + (e.textContent || '').trim().slice(0, 24) + '"';
    const scroller = e => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { if (['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(p).overflowX)) return true; } return false; };
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('dialog:not([open]), .sr-only, .skip, .toast, svg, .chart-tip')) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden' || cs.clipPath !== 'none') continue;
      if ((r.right > vw + 1 || r.left < -1) && !scroller(e)) out.outside.push(name(e));
      const hasText = [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
      if (hasText && cs.overflow !== 'visible' && cs.textOverflow !== 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.clipped.push(name(e));
    }
    out.broken = [...document.images].filter(i => !i.naturalWidth).map(i => i.src);
    return out;
  });
  const bad = r => r.overflow > 1 || r.outside.length || r.clipped.length || r.broken.length;
  const trim = r => ({ overflow: r.overflow, outside: r.outside.slice(0, 3), clipped: r.clipped.slice(0, 3), broken: r.broken.slice(0, 2) });
  const report = { pages: pages.length, combos: 0, problems: [], landscape: { checked: 0, problems: [] }, text200: { checked: 0, problems: [] } };

  for (const p of pages) for (const lang of ['en', 'ar', 'he']) for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 390, height: 844 });
    await load(p, lang, theme);
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: heightFor(w) });
      await page.waitForTimeout(40);
      const r = await layout();
      report.combos++;
      if (bad(r)) report.problems.push({ at: `${p}/${lang}/${theme}@${w}`, ...trim(r) });
    }
  }
  for (const p of pages) for (const [w, h] of [[844, 390], [667, 375]]) for (const lang of ['en', 'ar']) {
    await page.setViewportSize({ width: w, height: h });
    await load(p, lang, 'light');
    const r = await layout();
    report.landscape.checked++;
    if (bad(r)) report.landscape.problems.push({ at: `${p}/${lang}@${w}x${h}`, ...trim(r) });
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Page.enable');
  for (const p of pages) for (const lang of ['en', 'ar', 'he']) for (const [w, h] of [[1280, 800], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h });
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 32 } });
    await load(p, lang, 'light');
    await page.waitForTimeout(80);
    const r = await layout();
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16 } });
    report.text200.checked++;
    if (bad(r)) report.text200.problems.push({ at: `${p}/${lang}@${w}`, ...trim(r) });
  }
  report.problemCount = report.problems.length;
  report.problems = report.problems.slice(0, 40);
  report.errors = [...new Set(errors)].slice(0, 10);
  report.externalRequests = [...external];
  for (const e of ['pageerror', 'console', 'request']) page.removeAllListeners(e);
  return report;
}
