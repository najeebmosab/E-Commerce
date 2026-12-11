// Every designed view and state (assets/js/pages.js): errors, overflow, touch targets, text contrast,
// names and headings, focus not hidden behind fixed bars, and internal links.
// Run with Playwright MCP while tools/serve.mjs serves port 4318.
async (page) => {
  const base = 'http://127.0.0.1:4318/';
  const errors = [];
  for (const e of ['pageerror', 'console']) page.removeAllListeners(e);
  page.on('pageerror', e => errors.push(page.url().replace(base, '') + ' ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(page.url().replace(base, '') + ' ' + m.text()); });
  await page.goto(base + 'index.html');
  const views = await page.evaluate(() => PAGE_GROUPS.flatMap(g => g[1]).flatMap(p => p[3].map(([label, q]) => ({ file: p[1], label, q }))));
  const report = { views: views.length, loads: 0, overflow: [], targets: {}, targetsChecked: 0, contrast: {}, contrastChecked: 0, a11y: {}, hiddenFocus: {}, focusChecked: 0, links: 0, brokenLinks: [] };
  const links = new Set();
  const load = async (v, lang, theme, w, h = 844) => {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`${base}pages/${v.file}.html?${v.q}&lang=${lang}&theme=${theme}`, { waitUntil: 'load' });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.reload({ waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(260);
    report.loads++;
  };
  const note = (bucket, key, where) => { (bucket[key] ||= []).length < 4 && bucket[key].push(where); };

  const targets = () => page.evaluate(() => {
    const small = [];
    let total = 0;
    const modal = [...document.querySelectorAll('dialog[open]')].pop();
    for (const e of document.querySelectorAll('a[href], button, input, select, textarea, summary')) {
      if (e.closest('dialog:not([open]), .skip, .sr-only') || (modal && !modal.contains(e)) || e.type === 'hidden') continue;
      let r = e.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(e).visibility === 'hidden') continue;
      if (e.matches('.card h3 a')) r = e.closest('.card').getBoundingClientRect();
      if (e.matches('.c-name button') && getComputedStyle(e, '::after').content !== 'none') r = e.closest('li').getBoundingClientRect();
      if (e.matches('input[type=search]')) r = e.parentElement.getBoundingClientRect();
      if (e.matches('input[type=checkbox], input[type=radio]') && e.closest('label')) r = e.closest('label').getBoundingClientRect();
      total++;
      if (r.width < 43.5 || r.height < 43.5) small.push(`${e.tagName.toLowerCase()}.${e.className || ''} "${(e.getAttribute('aria-label') || e.textContent || e.name || '').trim().slice(0, 20)}" ${Math.round(r.width)}x${Math.round(r.height)}`);
    }
    return { total, small };
  });

  const contrast = () => page.evaluate(() => {
    const parse = c => { const m = c.match(/[\d.]+/g); return m ? { r: +m[0], g: +m[1], b: +m[2], a: m[3] === undefined ? 1 : +m[3] } : null; };
    const lum = ({ r, g, b }) => [r, g, b].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
    const bgOf = e => { for (let p = e; p; p = p.parentElement) { const cs = getComputedStyle(p); const c = parse(cs.backgroundColor); if (c && c.a > .95) return c; if (cs.backgroundImage !== 'none') return null; } return parse(getComputedStyle(document.body).backgroundColor); };
    const fail = [];
    let checked = 0;
    const modal = [...document.querySelectorAll('dialog[open]')].pop();
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('dialog:not([open]), .sr-only, .skip, .toast, svg, :disabled, option, .bone') || (modal && !modal.contains(e))) continue;
      if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
      if (!r.width || !r.height || cs.visibility === 'hidden' || +cs.opacity === 0 || cs.clipPath !== 'none' || e.closest('.p-bar:not(.scrolled) .title, .chart-tip')) continue;
      const bg = bgOf(e), fg = parse(cs.color);
      if (!bg || !fg) continue;
      checked++;
      const a = lum(fg), b = lum(bg), ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
      const px = parseFloat(cs.fontSize), large = px >= 24 || (px >= 18.66 && +cs.fontWeight >= 700);
      if (ratio < (large ? 3 : 4.5)) fail.push(`${e.tagName.toLowerCase()}.${e.className} "${e.textContent.trim().slice(0, 20)}" ${ratio.toFixed(2)}`);
    }
    return { checked, fail };
  });

  const names = () => page.evaluate(() => {
    const out = [];
    for (const e of document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea')) {
      const named = e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || (e.labels && [...e.labels].some(l => l.textContent.trim())) || (['A', 'BUTTON'].includes(e.tagName) && (e.textContent.trim() || e.querySelector('img[alt]:not([alt=""])')));
      if (!named) out.push('no name: ' + e.outerHTML.slice(0, 80));
    }
    for (const i of document.querySelectorAll('img:not([alt])')) out.push('no alt: ' + i.src);
    const ids = [...document.querySelectorAll('[id]')].map(e => e.id);
    ids.filter((x, i) => ids.indexOf(x) !== i).forEach(x => out.push('duplicate id: ' + x));
    const h1 = [...document.querySelectorAll('h1')].filter(h => !h.closest('dialog')).length;
    if (h1 !== 1) out.push('h1 count ' + h1);
    return out;
  });

  // tab through the page: the focused control must not be covered by a sticky or fixed bar
  const focusVisible = () => page.evaluate(async () => {
    const hidden = [];
    let n = 0;
    const list = [...document.querySelectorAll('main a[href], main button:not(:disabled), main input:not([type=hidden]):not(:disabled), main select, main textarea, main summary')].filter(e => e.getClientRects().length && !e.closest('dialog, .sr-only'));
    scrollTo(0, 0);
    for (const e of list) {
      e.focus();
      await new Promise(r => requestAnimationFrame(r));
      const target = e.matches('input[type=radio], input[type=checkbox]') ? e.closest('label') || e : e;
      const r = target.getBoundingClientRect();
      const pts = [[r.left + r.width / 2, r.top + r.height / 2], [r.left + 6, r.top + 6], [r.right - 6, r.bottom - 6]];
      const seen = pts.some(([x, y]) => { const hit = document.elementFromPoint(x, y); return hit && (target.contains(hit) || hit.contains(target) || hit.closest('.card, li')?.contains(target)); });
      n++;
      if (!seen) hidden.push(`${e.tagName.toLowerCase()} "${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20)}"`);
    }
    return { n, hidden };
  });

  for (const v of views) {
    const at = `${v.file} [${v.label}]`;
    for (const [lang, theme, w] of [['en', 'light', 390], ['en', 'light', 320], ['ar', 'dark', 390], ['he', 'light', 430], ['en', 'dark', 1440]]) {
      await load(v, lang, theme, w, w > 1000 ? 900 : 844);
      const over = await page.evaluate(() => {
        const d = [...document.querySelectorAll('dialog[open]')].pop();
        const box = d && (d.querySelector('.modal-body, .editor-body') || d);
        return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, dialog: box ? box.scrollWidth - box.clientWidth : 0 };
      });
      if (over.page > 1 || over.dialog > 1) report.overflow.push(`${at} ${lang}@${w} page ${over.page} dialog ${over.dialog}`);
      if (w < 1000) { const r = await targets(); report.targetsChecked += r.total; r.small.forEach(s => note(report.targets, s, `${at} @${w}`)); }
      if (w !== 320) { const c = await contrast(); report.contrastChecked += c.checked; c.fail.forEach(f => note(report.contrast, f, `${at} ${theme}@${w}`)); }
      if (w === 390 && lang === 'en') {
        (await names()).forEach(x => note(report.a11y, x, at));
        (await page.evaluate(() => [...document.querySelectorAll('a[href]')].map(a => a.href))).forEach(h => links.add(h.split('#')[0]));
        if (!(await page.$('dialog[open]'))) { const f = await focusVisible(); report.focusChecked += f.n; f.hidden.forEach(h => note(report.hiddenFocus, h, at)); }
      }
    }
  }
  const paths = [...new Set([...links].filter(l => l.startsWith(base)).map(l => l.split('?')[0]))];
  report.links = links.size;
  for (const p of paths) { const res = await page.request.get(p); if (!res.ok()) report.brokenLinks.push(p); }
  report.errors = [...new Set(errors)].slice(0, 20);
  for (const e of ['pageerror', 'console']) page.removeAllListeners(e);
  return report;
}
