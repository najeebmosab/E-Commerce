import fs from 'node:fs';
const j = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
console.log('vus', j.vus, 'rps', j.rps, 'apiCpu', j.apiCpuPct, 'ordersPlaced', j.ordersPlaced, 'minFreeMb', j.minFreeMb);
for (const [c, v] of Object.entries(j.classes)) { console.log(c, v.requests, JSON.stringify(v.status)); for (const [e, s] of Object.entries(v.endpoints)) console.log('  ', e, 'n=' + s.n, 'p50=' + s.p50, 'p95=' + s.p95, 'p99=' + s.p99); }
