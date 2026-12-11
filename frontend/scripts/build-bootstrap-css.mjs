// Compiles Bootstrap once and derives the right-to-left file from it with RTLCSS.
// The application loads exactly one of the two. Output is generated, so it is not committed.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import rtlcss from 'rtlcss';
import * as sass from 'sass';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const entry = join(root, 'scripts', 'bootstrap.scss');
const out = join(root, 'public', 'vendor');

const { css } = sass.compile(entry, {
  style: 'expanded',
  loadPaths: [join(root, 'node_modules')],
  quietDeps: true,
  // Bootstrap 5.3 still uses the old Sass module syntax.
  silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
});

// Minified last: RTLCSS needs the directive comments that minifying removes.
const minify = (source) => sass.compileString(source, { syntax: 'css', style: 'compressed' }).css;

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'bootstrap-ltr.css'), minify(css));
writeFileSync(join(out, 'bootstrap-rtl.css'), minify(rtlcss.process(css)));
console.log('Bootstrap CSS written to public/vendor (ltr and rtl).');
