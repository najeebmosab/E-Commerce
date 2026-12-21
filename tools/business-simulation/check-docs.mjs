// Checks relative links and image paths in the Markdown files given (or all docs touched by the showcase). Usage: node check-docs.mjs <repo root>
import fs from 'node:fs'; import path from 'node:path';
const root = path.resolve(process.argv[2] ?? '.'); let bad = 0, n = 0;
const files = ['README.md', 'docs/README.md', ...['visual-showcase', 'user-guide', 'business-workflows', 'screenshots'].flatMap((d) => fs.readdirSync(path.join(root, 'docs', d)).filter((f) => f.endsWith('.md')).map((f) => `docs/${d}/${f}`))];
for (const f of files) {
  const t = fs.readFileSync(path.join(root, f), 'utf8'); const slugs = (p) => fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  for (const m of t.matchAll(/!?\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const raw = m[1]; if (/^(https?:|mailto:)/.test(raw)) continue; n++;
    const [rel, hash] = raw.split('#'); const target = rel ? path.resolve(path.dirname(path.join(root, f)), decodeURI(rel)) : path.join(root, f);
    if (!fs.existsSync(target)) { console.log('MISSING', f, '->', raw); bad++; continue; }
    if (hash && target.endsWith('.md')) { const heads = [...slugs(target).matchAll(/^#{1,6}\s+(.*)$/gm)].map((h) => h[1].toLowerCase().replace(/[`*]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, '').trim().replace(/\s+/g, '-')); if (!heads.includes(hash)) { console.log('ANCHOR', f, '->', raw); bad++; } }
  }
}
console.log(n, 'links checked,', bad, 'problems');
process.exit(bad ? 1 : 0);
