// Round 4 charts from the raw JSON files (no invented numbers). node make-charts-r4.mjs
import fs from 'node:fs';
const R = (f) => JSON.parse(fs.readFileSync(new URL(`../../docs/performance/raw/${f}`, import.meta.url)));
const out = new URL('../../docs/performance/charts/', import.meta.url);
function bars(title, unit, groups, file, log = false) {
  const W = 820, rowH = 26, L = 250, T = 46, H = T + groups.length * rowH + 30;
  const max = Math.max(...groups.map((g) => g.v)); const sx = (v) => log ? (Math.log10(Math.max(v, 1)) / Math.log10(max)) * (W - L - 90) : (v / max) * (W - L - 90);
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/><text x="12" y="24" font-size="15" font-weight="600">${title}</text>`;
  groups.forEach((g, i) => { const y = T + i * rowH; s += `<text x="${L - 8}" y="${y + 14}" text-anchor="end">${g.name}</text><rect x="${L}" y="${y}" width="${Math.max(2, sx(g.v))}" height="18" fill="${g.color}"/><text x="${L + sx(g.v) + 6}" y="${y + 14}">${g.v} ${unit}</text>`; });
  fs.writeFileSync(new URL(file, out), s + '</svg>');
}
const A = (f, cls, op, k) => R(f).classes[cls].endpoints[op][k];
const base = 'r4-orderlist-baseline.json', fix = 'r4-orderlist-fix2.json';
bars('Order lists under saturating load (60 VUs, same dataset): p95, before vs after Round 4', 'ms', [
  { name: 'admin orders: before', v: A(base, 'admin', 'orders list', 'p95'), color: '#b45309' },
  { name: 'admin orders: after', v: A(fix, 'admin', 'orders list', 'p95'), color: '#15803d' },
  { name: 'customer my orders: before', v: A(base, 'customer', 'my orders', 'p95'), color: '#b45309' },
  { name: 'customer my orders: after', v: A(fix, 'customer', 'my orders', 'p95'), color: '#15803d' },
], 'r4-order-list-p95.svg');
bars('Order lists p99 (same runs)', 'ms', [
  { name: 'admin orders: before', v: A(base, 'admin', 'orders list', 'p99'), color: '#b45309' },
  { name: 'admin orders: after', v: A(fix, 'admin', 'orders list', 'p99'), color: '#15803d' },
  { name: 'customer my orders: before', v: A(base, 'customer', 'my orders', 'p99'), color: '#b45309' },
  { name: 'customer my orders: after', v: A(fix, 'customer', 'my orders', 'p99'), color: '#15803d' },
], 'r4-order-list-p99.svg');
bars('Slowest uncached probe request during the run', 'ms', [
  { name: 'before (180 s)', v: R(base).probe.max, color: '#b45309' },
  { name: 'after, indexes only (180 s)', v: R('r4-orderlist-indexed.json').probe.max, color: '#b45309' },
  { name: 'after, + customer query fix (120 s)', v: R(fix).probe.max, color: '#15803d' },
  { name: 'after, 60-minute soak', v: R('soak60-mixed.json').probe.max, color: '#15803d' },
], 'r4-probe-max.svg');
const t = fs.readFileSync(new URL('../../docs/performance/raw/soak60-resources.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const W = 820, H = 300, L = 60, T = 40; const n = t.length; const mx = Math.max(...t.map((r) => +r[1]), 1);
const pts = (i) => t.map((r, k) => `${L + (k / (n - 1)) * (W - L - 20)},${H - 40 - (+r[i] / mx) * (H - T - 50)}`).join(' ');
fs.writeFileSync(new URL('r4-soak60-memory.svg', out), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/><text x="12" y="24" font-size="15" font-weight="600">60-minute soak: API working set and private bytes (MB, peak ${mx})</text><polyline fill="none" stroke="#2563eb" stroke-width="2" points="${pts(1)}"/><polyline fill="none" stroke="#b45309" stroke-width="2" points="${pts(2)}"/><text x="70" y="${H - 14}">blue = working set, orange = private bytes, 0 to 60 min</text></svg>`);
console.log('charts written');
