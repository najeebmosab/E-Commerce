// Writes the four identical HTML shells for each concept. Usage: node make-pages.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const concepts = {
  'concept-a': ['Concept A', 'family=Bodoni+Moda:ital,opsz,wght@0,6..96,400;1,6..96,400&family=Hanken+Grotesk:wght@400;600;700&family=Amiri:wght@400;700&family=Noto+Sans+Arabic:wght@400;600;700&family=Frank+Ruhl+Libre:wght@400;700&family=Assistant:wght@400;600;700'],
  'concept-b': ['Concept B', 'family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=IBM+Plex+Sans+Hebrew:wght@400;500;600;700'],
  'concept-c': ['Concept C', 'family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,400..800&family=Rubik:wght@400;500;600;700;900&family=Alexandria:wght@700;800'],
};
for (const [dir, [label, fonts]] of Object.entries(concepts)) {
  fs.mkdirSync(path.join(root, dir), { recursive: true });
  for (const screen of ['home', 'product', 'dashboard', 'products']) {
    fs.writeFileSync(path.join(root, dir, `${screen}.html`), `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Tessel · ${label}</title>
<script src="../shared/data.js"></script>
<script src="../shared/i18n.js"></script>
<script src="../shared/core.js"></script>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${fonts}&display=swap">
<link rel="stylesheet" href="../shared/base.css">
<link rel="stylesheet" href="styles.css">
</head>
<body data-screen="${screen}" data-concept="${label}">
<div id="app"></div>
<noscript>This prototype needs JavaScript.</noscript>
<script src="app.js"></script>
</body>
</html>
`);
  }
}
console.log('pages written');
