// Builds SVG charts from the raw JSON results (no invented numbers). Usage: node make-charts.mjs
import fs from 'node:fs';
const raw = (f) => JSON.parse(fs.readFileSync(new URL(`../../docs/performance/raw/${f}.json`, import.meta.url))).results;
const series = [
  { name: 'Before (baseline ramp)', file: 'read-ramp-1', color: '#b45309' },
  { name: 'After query fix, cache off (A/B, 2 runs avg)', file: 'ab', color: '#2563eb' },
  { name: 'After query fix + cache, repeating keys', file: 'read-ramp-3-query-fix-plus-cache', color: '#15803d' },
  { name: 'Cache on, all keys unique (worst case)', file: 'read-diverse-keys-cache-on', color: '#7c3aed' },
];
const ab = ['ab-new-r1', 'ab-new-r2'].map(raw);
const abAvg = [25, 100, 200].map((v) => { const rows = ab.map((r) => r.find((x) => x.vus === v)); return { vus: v, rps: (rows[0].rps + rows[1].rps) / 2, p95: (rows[0].p95 + rows[1].p95) / 2 }; });
const data = series.map((s) => ({ ...s, rows: s.file === 'ab' ? abAvg : raw(s.file).filter((r) => !r.aborted) }));
function chart(title, key, ylabel, log) {
  const W = 760, H = 380, L = 70, R = 20, T = 40, B = 60;
  const xs = [...new Set(data.flatMap((d) => d.rows.map((r) => r.vus)))].sort((a, b) => a - b);
  const ys = data.flatMap((d) => d.rows.map((r) => r[key]));
  const ymax = Math.max(...ys) * 1.1, ymin = log ? Math.min(...ys) * 0.8 : 0;
  const X = (v) => L + (Math.log(v) - Math.log(xs[0])) / (Math.log(xs.at(-1)) - Math.log(xs[0])) * (W - L - R);
  const Y = (v) => log ? T + (1 - (Math.log(v) - Math.log(ymin)) / (Math.log(ymax) - Math.log(ymin))) * (H - T - B) : T + (1 - v / ymax) * (H - T - B);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H + 90}" font-family="Segoe UI, sans-serif" font-size="12"><rect width="100%" height="100%" fill="#fff"/><text x="${L}" y="22" font-size="15" font-weight="600">${title}</text>`;
  for (const x of xs) s += `<line x1="${X(x)}" x2="${X(x)}" y1="${T}" y2="${H - B}" stroke="#eee"/><text x="${X(x)}" y="${H - B + 16}" text-anchor="middle">${x}</text>`;
  const ticks = log ? [10, 30, 100, 300, 1000, 3000, 10000].filter((t) => t >= ymin && t <= ymax) : [0, 1, 2, 3, 4, 5].map((i) => ymax / 5 * i);
  for (const t of ticks) s += `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="#eee"/><text x="${L - 6}" y="${Y(t) + 4}" text-anchor="end">${Math.round(t)}</text>`;
  s += `<text x="${(L + W - R) / 2}" y="${H - B + 38}" text-anchor="middle">Concurrent virtual users (log scale)</text><text transform="translate(16 ${(T + H - B) / 2}) rotate(-90)" text-anchor="middle">${ylabel}</text>`;
  data.forEach((d, i) => {
    const pts = d.rows.map((r) => `${X(r.vus)},${Y(r[key])}`).join(' ');
    s += `<polyline fill="none" stroke="${d.color}" stroke-width="2" points="${pts}"/>` + d.rows.map((r) => `<circle cx="${X(r.vus)}" cy="${Y(r[key])}" r="3" fill="${d.color}"/>`).join('');
    s += `<rect x="${L}" y="${H + 8 + i * 18}" width="10" height="10" fill="${d.color}"/><text x="${L + 16}" y="${H + 17 + i * 18}">${d.name}</text>`;
  });
  return s + '</svg>';
}
fs.mkdirSync(new URL('../../docs/performance/charts/', import.meta.url), { recursive: true });
fs.writeFileSync(new URL('../../docs/performance/charts/read-throughput.svg', import.meta.url), chart('Catalog read throughput, one laptop (measured)', 'rps', 'Requests per second', true));
fs.writeFileSync(new URL('../../docs/performance/charts/read-p95.svg', import.meta.url), chart('Catalog read p95 latency, one laptop (measured)', 'p95', 'p95 latency, ms', true));
console.log('charts written');
