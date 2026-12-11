async (page) => {
  const errors = [];
  const h = e => errors.push(page.url() + ' ' + e.message);
  page.on('pageerror', h);
  const bad = [];
  let checks = 0;
  const widths = [320, 390, 430, 768, 1024, 1440, 1920, 3840];
  for (const c of ['a','b','c']) for (const s of ['home','product','dashboard','products']) for (const lang of ['en','ar','he']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`http://127.0.0.1:4317/concept-${c}/${s}.html?lang=${lang}&theme=light`, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: w > 3000 ? 2160 : w > 1000 ? 900 : 800 });
      await page.waitForTimeout(60);
      checks++;
      const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: document.documentElement.clientWidth }));
      if (r.sw > r.vw + 1) bad.push(`${c}/${s}/${lang}@${w}: ${r.sw}/${r.vw}`);
    }
  }
  page.off('pageerror', h);
  return { checks, errors, bad };
}
