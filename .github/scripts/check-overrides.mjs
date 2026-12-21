// Fails when the approved npm overrides (DEC-109 D1, docs/security/DEPENDENCY_OVERRIDES.md) change or stop being what
// the installed tree resolves to. Changing an override on purpose means editing APPROVED below in the same pull request,
// which makes the change visible to a reviewer.
// Usage: node .github/scripts/check-overrides.mjs   (from the repository root, after `npm ci` in frontend/)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const APPROVED = { semver: '7.8.6', tar: '8.1.10', 'css-what': '8.1.0', minimatch: '11.0.19', glob: '15.0.9' };
const frontend = new URL('../../frontend/', import.meta.url);
const problems = [];

const declared = JSON.parse(readFileSync(new URL('package.json', frontend), 'utf8')).overrides ?? {};
for (const [name, version] of Object.entries(APPROVED)) {
  if (declared[name] !== version) problems.push(`package.json overrides.${name} is ${declared[name] ?? 'missing'}, approved ${version}`);
}
for (const name of Object.keys(declared)) {
  if (!(name in APPROVED)) problems.push(`package.json has an override that is not approved: ${name}`);
}

// Every copy of an overridden package in the installed tree must be the approved version.
const tree = JSON.parse(
  execFileSync('npm', ['ls', ...Object.keys(APPROVED), '--all', '--json'], {
    cwd: frontend, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, shell: process.platform === 'win32',
  }),
);
const seen = {};
(function walk(deps) {
  for (const [name, info] of Object.entries(deps ?? {})) {
    if (name in APPROVED) {
      (seen[name] ??= new Set()).add(info.version);
      if (info.version !== APPROVED[name]) problems.push(`${name} resolves to ${info.version}, approved ${APPROVED[name]}`);
    }
    walk(info.dependencies);
  }
})(tree.dependencies);
for (const name of Object.keys(APPROVED)) {
  if (!seen[name]) problems.push(`${name} is not in the installed tree (expected ${APPROVED[name]})`);
}

if (problems.length > 0) {
  console.error('Dependency override check FAILED:\n - ' + problems.join('\n - '));
  process.exit(1);
}
console.log('Dependency overrides match the approved set:', Object.entries(APPROVED).map(([n, v]) => `${n}@${v}`).join(', '));
