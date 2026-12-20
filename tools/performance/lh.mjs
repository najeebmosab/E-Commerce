// Lighthouse runner for the production frontend build behind serve.mjs (local only).
// Usage: node lh.mjs --lh <folder with lighthouse installed> --chrome <chrome.exe> --url http://localhost:4300/products
//          [--runs 3] [--form-factor mobile|desktop] [--out file.json] [--tag label]
// desktop = Lighthouse's desktop preset (40 ms RTT, 10 Mbps, no CPU slowdown). Default is Lighthouse's mobile profile (simulated slow 4G, 4x CPU), cold cache, as in the Stage 09 report.
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { join } from 'node:path';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const url = arg('url', 'http://localhost:4300/');
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(url)) { console.error('refusing non-local target'); process.exit(2); }
const lhDir = arg('lh'); const chrome = arg('chrome'); const runs = Number(arg('runs', 3)); const ff = arg('form-factor', 'mobile');
const require = createRequire(join(lhDir, 'x.js'));
const lighthouse = (await import(pathToFileURL(require.resolve('lighthouse')).href)).default;
const { launch } = await import(pathToFileURL(require.resolve('chrome-launcher')).href);

const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const rows = [];
for (let i = 0; i < runs; i++) {
  const c = await launch({ chromePath: chrome, chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'] });
  try {
    const r = await lighthouse(url, { port: c.port, output: 'json', logLevel: 'error', onlyCategories: ['performance'],
      formFactor: ff, screenEmulation: ff === 'desktop' ? { mobile: false, width: 1350, height: 940, deviceScaleFactor: 1, disabled: false } : undefined,
      throttlingMethod: 'simulate',
      throttling: ff === 'desktop' ? { rttMs: 40, throughputKbps: 10240, cpuSlowdownMultiplier: 1, requestLatencyMs: 0, downloadThroughputKbps: 0, uploadThroughputKbps: 0 } : undefined });
    const a = r.lhr.audits;
    rows.push({ lcp: a['largest-contentful-paint'].numericValue, fcp: a['first-contentful-paint'].numericValue, tbt: a['total-blocking-time'].numericValue,
      cls: a['cumulative-layout-shift'].numericValue, ttfb: a['server-response-time'].numericValue, si: a['speed-index'].numericValue,
      score: r.lhr.categories.performance.score, bytes: a['total-byte-weight'].numericValue, requests: a['network-requests'].details.items.length,
      lcpElement: a['largest-contentful-paint-element']?.details?.items?.[0]?.items?.[0]?.node?.snippet?.slice(0, 120) ?? null,
      bench: r.lhr.environment.benchmarkIndex });
    if (i === 0 && arg('save-report')) writeFileSync(arg('save-report'), JSON.stringify(r.lhr));
  } finally { await c.kill(); }
}
const summary = { url, formFactor: ff, runs, tag: arg('tag', ''), at: new Date().toISOString(),
  median: Object.fromEntries(['lcp', 'fcp', 'tbt', 'cls', 'ttfb', 'si', 'score', 'bytes', 'requests'].map((k) => [k, +med(rows.map((x) => x[k])).toFixed(3)])), rows };
console.log(JSON.stringify(summary.median), '\nLCP runs:', rows.map((x) => Math.round(x.lcp)).join(','), ' TBT runs:', rows.map((x) => Math.round(x.tbt)).join(','), ' bench:', rows.map((x) => Math.round(x.bench)).join(','), '\nLCP element:', rows[0].lcpElement);
if (arg('out')) writeFileSync(arg('out'), JSON.stringify(summary, null, 1));
