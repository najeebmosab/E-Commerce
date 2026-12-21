// Round 6 charts, drawn only from raw files in docs/performance/raw. node make-charts-r6.mjs
import fs from 'node:fs';
const R = (f) => JSON.parse(fs.readFileSync(new URL(`../../docs/performance/raw/${f}`, import.meta.url)));
const out = new URL('../../docs/performance/charts/', import.meta.url);
function bars(title, groups, file) {
  const W = 820, rowH = 24, L = 280, T = 46, H = T + groups.length * rowH + 24; const max = Math.max(...groups.map((g) => g.v));
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/><text x="12" y="24" font-size="15" font-weight="600">${title}</text>`;
  groups.forEach((g, i) => { const y = T + i * rowH, w = Math.max(2, (g.v / max) * (W - L - 90)); s += `<text x="${L - 8}" y="${y + 13}" text-anchor="end">${g.name}</text><rect x="${L}" y="${y}" width="${w}" height="17" fill="${g.color ?? '#2563eb'}"/><text x="${L + w + 6}" y="${y + 13}">${Math.round(g.v)}</text>`; });
  fs.writeFileSync(new URL(file, out), s + '</svg>');
}
// 1. 120-minute soak: per-endpoint p95
const m = R('r6-soak120-mixed.json'); const g = [];
for (const [c, v] of Object.entries(m.classes)) for (const [e, x] of Object.entries(v.endpoints)) g.push({ name: `${c} ${e}`, v: x.p95, color: x.p95 > 500 ? '#b45309' : '#15803d' });
bars(`120-minute soak (60 users, ${m.rps} req/s): p95 per endpoint, ms (amber = above 500 ms)`, g, 'r6-soak120-p95.svg');
// 2. Soak: API working set, private bytes and handles over time
const t = fs.readFileSync(new URL('../../docs/performance/raw/r6-soak120-resources.csv', import.meta.url), 'utf8').trim().split('\n').slice(1).map((l) => l.split(',')).filter((r) => r.length >= 6);
// Only the load window: the sampler kept running after the load ended (idle tail). Sample spacing from the clock column.
const clock = (r) => new Date(r[0]).getTime(); const spacing = (clock(t[t.length - 1]) - clock(t[0])) / (t.length - 1) / 1000;
t.length = Math.min(t.length, Math.round(m.seconds / spacing));
const W = 820, H = 300, L = 60, T = 40, n = t.length;
const line = (i, mx, color) => `<polyline fill="none" stroke="${color}" stroke-width="2" points="${t.map((r, k) => `${L + (k / (n - 1)) * (W - L - 20)},${H - 40 - (+r[i] / mx) * (H - T - 50)}`).join(' ')}"/>`;
const mxMb = Math.max(...t.map((r) => +r[1])), mxH = Math.max(...t.map((r) => +r[3]));
fs.writeFileSync(new URL('r6-soak120-resources.svg', out), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Segoe UI,Arial" font-size="12"><rect width="${W}" height="${H}" fill="#fff"/><text x="12" y="24" font-size="15" font-weight="600">120-minute soak: API working set / private (MB, peak ${mxMb}) and handles (peak ${mxH}); ${n} samples</text>${line(1, mxMb, '#2563eb')}${line(2, mxMb, '#b45309')}${line(3, mxH, '#7c3aed')}<text x="70" y="${H - 14}">blue = working set, orange = private bytes, purple = handles (own scale), 0 to about 120 min</text></svg>`);
// 3. Admin routes, Lighthouse LCP median, mobile vs desktop, idle
const f = R('r6-frontend-auth-en-idle.json').lighthouse; const ls = [];
for (const k of Object.keys(f)) ls.push({ name: k, v: f[k].median.lcp, color: k.startsWith('mobile') ? '#b45309' : '#15803d' });
bars('Administration routes, Lighthouse LCP median (ms); target 2,500; amber = mobile, green = desktop', ls, 'r6-admin-lcp.svg');
console.log('r6 charts written', g.length, n);
