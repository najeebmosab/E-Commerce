// Authenticated frontend measurements against the production build behind serve.mjs (local, throwaway API only):
//   1. Lighthouse (performance) on administration routes, mobile and desktop profiles, in a browser that is already signed in;
//   2. browser memory (JS heap after forced GC, DOM nodes, listeners) and its growth over repeated route changes;
//   3. interaction latency: Event Timing durations (an INP proxy) and click-to-content time for sidebar navigation.
// node frontend-auth.mjs --lh <folder with lighthouse and puppeteer-core> --chrome <chrome.exe> --web http://localhost:4300
//      [--only interaction]  --email <admin> --password-env PERF_ADMIN_PASSWORD --out file.json [--runs 3] [--lang en|ar|he] [--routes /admin,/admin/orders]
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const web = arg('web', 'http://localhost:4300');
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(web)) { console.error('refusing non-local target'); process.exit(2); }
const lhDir = arg('lh'); const chrome = arg('chrome'); const runs = Number(arg('runs', 3));
const email = arg('email'); const password = process.env[arg('password-env', 'PERF_ADMIN_PASSWORD')];
if (!email || !password) { console.error('admin credentials missing'); process.exit(2); }
const lang = arg('lang', 'en');
const routes = arg('routes', '/admin,/admin/orders,/admin/products,/admin/inventory,/admin/customers,/admin/coupons').split(',');
const require = createRequire(join(lhDir, 'x.js'));
const puppeteer = require('puppeteer-core');
const lighthouse = (await import(pathToFileURL(require.resolve('lighthouse')).href)).default;
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function signedIn(width, height, mobile) {
  const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-gpu', '--remote-debugging-port=0'] });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  await page.evaluateOnNewDocument((l) => { try { localStorage.setItem('language', l); localStorage.setItem('lang', l); } catch { } }, lang);
  await page.goto(`${web}/sign-in`, { waitUntil: 'networkidle0' });
  await page.type('input[autocomplete="username"]', email);
  await page.type('input[autocomplete="current-password"]', password);
  await Promise.all([page.waitForFunction(() => !location.pathname.includes('sign-in'), { timeout: 30000 }), page.click('button[type="submit"]')]);
  await sleep(1500);
  return { browser, page };
}

const result = { at: new Date().toISOString(), web, lang, runs, lighthouse: {}, memory: null, interaction: null };

// 1. Lighthouse per route and profile (a fresh signed-in browser per profile; each run is a full reload, the refresh cookie renews the session)
for (const profile of arg('only') === 'interaction' ? [] : ['mobile', 'desktop']) {
  const { browser, page } = await signedIn(profile === 'mobile' ? 412 : 1350, profile === 'mobile' ? 823 : 940, profile === 'mobile');
  const port = Number(new URL(browser.wsEndpoint()).port);
  for (const route of routes) {
    const rows = [];
    for (let i = 0; i < runs; i++) {
      try {
        const r = await lighthouse(web + route, {
          port, output: 'json', logLevel: 'error', onlyCategories: ['performance'], formFactor: profile,
          screenEmulation: profile === 'desktop' ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false } : undefined,
          throttlingMethod: 'simulate', disableStorageReset: true,
          throttling: profile === 'desktop' ? { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 } : undefined });
        const a = r.lhr.audits; const finalUrl = r.lhr.finalDisplayedUrl;
        rows.push({ finalUrl, signedIn: !/sign-in|unauthorized/.test(finalUrl), lcp: a['largest-contentful-paint'].numericValue, fcp: a['first-contentful-paint'].numericValue,
          tbt: a['total-blocking-time'].numericValue, cls: a['cumulative-layout-shift'].numericValue, si: a['speed-index'].numericValue, score: r.lhr.categories.performance.score,
          bytes: a['total-byte-weight'].numericValue, ttfb: a['server-response-time'].numericValue });
      } catch (e) { rows.push({ error: String(e.message).slice(0, 120) }); }
    }
    const ok = rows.filter((x) => !x.error && x.signedIn);
    result.lighthouse[`${profile} ${route}`] = { valid: ok.length, of: runs, notSignedIn: rows.filter((x) => x.signedIn === false).length, errors: rows.filter((x) => x.error).length,
      median: ok.length ? Object.fromEntries(['lcp', 'fcp', 'tbt', 'cls', 'si', 'score', 'bytes', 'ttfb'].map((k) => [k, +med(ok.map((x) => x[k])).toFixed(3)])) : null, rows };
    console.log(profile, route, JSON.stringify(result.lighthouse[`${profile} ${route}`].median), `valid ${ok.length}/${runs}`);
  }
  await browser.close();
}

// 2 and 3. Memory and interaction latency on the desktop profile: 30 client-side route changes through the sidebar links
{
  const { browser, page } = await signedIn(1350, 940, false);
  const cdp = await page.createCDPSession();
  await cdp.send('Performance.enable');
  await page.evaluateOnNewDocument(() => {
    window.__events = [];
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__events.push({ name: e.name, duration: e.duration }); }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  const heap = async () => {
    await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
    const m = Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((x) => [x.name, x.value]));
    return { jsHeapMb: +(m.JSHeapUsedSize / 1048576).toFixed(1), domNodes: m.Nodes, listeners: m.JSEventListeners, documents: m.Documents };
  };
  await page.goto(`${web}/admin`, { waitUntil: 'networkidle0' });
  const start = await heap(); const samples = [start]; const nav = [];
  const links = ['/admin/orders', '/admin/products', '/admin/inventory', '/admin/customers', '/admin/coupons', '/admin'];
  for (let round = 0; round < 5; round++) {
    for (const href of links) {
      const t0 = Date.now();
      // Real mouse input (so that Event Timing records it), not element.click()
      const handle = await page.$(`a[href="${href}"]`);
      const box = handle ? await handle.boundingBox() : null;
      if (!box) { nav.push({ href, ms: null }); continue; }
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForFunction((h) => location.pathname === h, { timeout: 15000 }, href).catch(() => { });
      await page.waitForNetworkIdle({ idleTime: 300, timeout: 15000 }).catch(() => { });
      nav.push({ href, ms: Date.now() - t0 - 300 });
    }
    samples.push(await heap());
  }
  const events = (await page.evaluate(() => window.__events)) ?? [];
  const dur = events.map((e) => e.duration).sort((a, b) => a - b);
  const byRoute = {};
  for (const n of nav) if (n.ms != null) (byRoute[n.href] ??= []).push(n.ms);
  result.memory = { start, afterRounds: samples.slice(1), growthMb: +(samples.at(-1).jsHeapMb - start.jsHeapMb).toFixed(1), domNodesEnd: samples.at(-1).domNodes };
  result.interaction = { eventTimingCount: dur.length, worstMs: dur.at(-1) ?? 0, p98Ms: dur[Math.floor(dur.length * 0.98)] ?? 0,
    routeChangeMedianMs: Object.fromEntries(Object.entries(byRoute).map(([k, v]) => [k, med(v)])), routeChangeMissingLinks: nav.filter((n) => n.ms == null).length };
  console.log('memory', JSON.stringify(result.memory)); console.log('interaction', JSON.stringify(result.interaction));
  await browser.close();
}
if (arg('out')) writeFileSync(arg('out'), JSON.stringify(result, null, 1));
