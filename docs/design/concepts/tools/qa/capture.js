async (page) => {
  const base = 'docs/design/concepts/screenshots';
  const screens = ['home', 'product', 'dashboard', 'products'];
  const shots = [];
  for (const c of ['a', 'b', 'c']) {
    for (const s of screens) shots.push([c, s, 1440, 'light', 'en', 'desktop']);
    for (const s of screens) shots.push([c, s, 390, 'light', 'en', 'mobile']);
    shots.push([c, 'home', 1440, 'dark', 'en', 'dark']);
    shots.push([c, 'dashboard', 1440, 'dark', 'en', 'dark']);
    shots.push([c, 'product', 1440, 'light', 'ar', 'rtl']);
    shots.push([c, 'dashboard', 390, 'light', 'he', 'rtl']);
    for (const w of [320, 768]) for (const s of ['dashboard', 'products']) shots.push([c, s, w, 'light', 'en', 'inspection']);
  }
  const errors = [], saved = [], broken = [];
  const h = e => errors.push(page.url() + ' ' + e.message);
  page.on('pageerror', h);
  for (const [c, s, w, theme, lang, group] of shots) {
    await page.setViewportSize({ width: w, height: w >= 1000 ? 900 : w >= 700 ? 1024 : 844 });
    await page.goto(`http://127.0.0.1:4317/concept-${c}/${s}.html?lang=${lang}&theme=${theme}`, { waitUntil: 'networkidle' });
    await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    const bad = await page.evaluate(() => [...document.images].filter(i => !i.naturalWidth).map(i => i.src));
    if (bad.length) broken.push(...bad);
    await page.waitForTimeout(250);
    const path = `${base}/concept-${c}/${s}/${s}--${w}--${theme}--${lang}.jpg`;
    // below the desktop breakpoint, grow the viewport to the page so fixed bars sit at the end, not mid-page
    if (w < 900) { const full = await page.evaluate(() => document.documentElement.scrollHeight); await page.setViewportSize({ width: w, height: full }); await page.waitForTimeout(200); }
    await page.screenshot({ path, fullPage: true, type: 'jpeg', quality: 86 });
    saved.push({ c, s, w, theme, lang, group, path });
  }
  page.off('pageerror', h);
  const fonts = await page.evaluate(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family).filter((v, i, a) => a.indexOf(v) === i));
  return { count: saved.length, errors, broken, fonts };
}
