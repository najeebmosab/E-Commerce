// Regenerates the 16 HTML shells. Usage: node tools/make-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'pages');
const STORE = ['store-shop', 'store-buy', 'store-account'];
const ADMIN = ['store-buy', 'store-account', 'admin-core', 'admin-ops', 'admin-manage'];
const PAGES = ['home', 'products', 'product', 'cart', 'checkout', 'orders', 'profile', 'auth',
  'admin-dashboard', 'admin-products', 'admin-categories', 'admin-inventory', 'admin-orders', 'admin-customers', 'admin-coupons', 'admin-settings'];
const CSS = ['../assets/fonts/fonts.css', 'tokens', 'base', 'components', 'store', 'admin', 'final'];

for (const name of PAGES) {
  const scripts = ['data', 'i18n', 'core', ...(name.startsWith('admin-') ? ADMIN : STORE)];
  fs.writeFileSync(path.join(out, `${name}.html`), `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Tessel</title>
<link rel="preload" href="../assets/fonts/bricolage-grotesque-latin-500-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="../assets/fonts/instrument-sans-latin-400-700.woff2" as="font" type="font/woff2" crossorigin>
${CSS.map(c => `<link rel="stylesheet" href="${c.includes('/') ? c : `../assets/css/${c}.css`}">`).join('\n')}
${scripts.map(s => `<script src="../assets/js/${s}.js" defer></script>`).join('\n')}
<script src="../assets/js/start.js" defer></script>
</head>
<body data-page="${name}">
<div id="app"></div>
<noscript>This prototype needs JavaScript.</noscript>
</body>
</html>
`);
}
console.log(`${PAGES.length} pages written`);
