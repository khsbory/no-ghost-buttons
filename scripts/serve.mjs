// Minimal local static server. Loopback only, read-only, no dependencies.
// Usage: node scripts/serve.mjs [--dir .] [--port 4173] [--prefix /]
// --prefix mounts the directory under a subpath (e.g. /kiroween2026/) to prove relative links.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => {
    if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
    return acc;
  }, []),
);
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, args.dir ?? '.');
const port = Number(args.port ?? 4173);
let prefix = args.prefix ?? '/';
if (!prefix.startsWith('/')) prefix = `/${prefix}`;
if (!prefix.endsWith('/')) prefix = `${prefix}/`;

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};
// Never serve these when serving the repository root.
const BLOCKED = /(^|[\\/])(node_modules|\.git|board_v1|kiro-logs|progress-[^\\/]*\.json)([\\/]|$)/;

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (!path.startsWith(prefix)) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      return;
    }
    path = path.slice(prefix.length);
    const file = normalize(join(dir, path));
    if (file !== dir && !file.startsWith(dir + sep)) {
      res.writeHead(403, { 'content-type': 'text/plain' }).end('Forbidden');
      return;
    }
    if (BLOCKED.test(file.slice(dir.length))) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      return;
    }
    let target = file;
    const s = await stat(target).catch(() => null);
    if (s?.isDirectory()) target = join(target, 'index.html');
    const body = await readFile(target);
    res.writeHead(200, {
      'content-type': TYPES[extname(target)] ?? (target.endsWith('LICENSE') ? 'text/plain; charset=utf-8' : 'application/octet-stream'),
      'cache-control': 'no-store',
    });
    res.end(body);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
  }
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Serving ${dir} at http://127.0.0.1:${port}${prefix}\n`);
});
