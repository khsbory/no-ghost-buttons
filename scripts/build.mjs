// Static build: copies the portal, template and apps into dist/ with no transformation.
// Local only. Fails if any shipped HTML/CSS/JS uses an absolute or external URL,
// so the output works when hosted under any project subpath (relative links only).
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const ENTRIES = ['index.html', 'LICENSE', 'template', 'apps'];

rmSync(dist, { recursive: true, force: true });
mkdirSync(dist, { recursive: true });
for (const entry of ENTRIES) {
  const from = resolve(root, entry);
  if (existsSync(from)) cpSync(from, resolve(dist, entry), { recursive: true });
}

function* walk(d) {
  for (const name of readdirSync(d)) {
    const p = join(d, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

// href/src/url()/import that start with "/", "//", a scheme, or "http" are rejected.
const BAD = [
  /\b(?:href|src|action)\s*=\s*["'](?:\/|[a-z][a-z0-9+.-]*:)/i,
  /url\(\s*["']?(?:\/|[a-z][a-z0-9+.-]*:)/i,
  /\bfrom\s+["'](?:\/|[a-z][a-z0-9+.-]*:)/,
  /\bimport\s*\(\s*["'](?:\/|[a-z][a-z0-9+.-]*:)/,
];
const problems = [];
let files = 0;
for (const f of walk(dist)) {
  files += 1;
  if (!/\.(html|css|js|mjs)$/.test(f)) continue;
  const text = readFileSync(f, 'utf8');
  for (const re of BAD) {
    const m = text.match(re);
    if (m) problems.push(`${relative(dist, f)}: absolute/external URL: ${m[0]}`);
  }
}
if (problems.length) {
  process.stderr.write(`Build failed:\n${problems.join('\n')}\n`);
  process.exit(1);
}
process.stdout.write(`Built ${files} files into dist/ (relative links only).\n`);
