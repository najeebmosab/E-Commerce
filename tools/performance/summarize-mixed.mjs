// Compact comparison of mixed.mjs outputs: node summarize-mixed.mjs a.json [b.json ...]
import fs from 'node:fs';
for (const f of process.argv.slice(2)) {
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  console.log(`\n== ${f}  vus=${j.vus} s=${j.seconds} rps=${j.rps} orders=${j.ordersPlaced}`);
  for (const [cls, c] of Object.entries(j.classes ?? {})) {
    for (const [op, m] of Object.entries(c.endpoints ?? {})) {
      if (m && typeof m === 'object' && 'p95' in m) console.log(`${cls.padEnd(9)} ${op.padEnd(22)} n=${String(m.n).padStart(6)} p50=${m.p50} p95=${m.p95} p99=${m.p99}`);
    }
  }
  if (j.probe) console.log('probe', JSON.stringify(j.probe).slice(0, 200));
  if (j.incidents) console.log('incidents', JSON.stringify(j.incidents).slice(0, 300));
}
