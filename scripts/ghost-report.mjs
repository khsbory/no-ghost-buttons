// Runs the locally installed Playwright tests and writes a labeled ghost report.
// Report only: no fixes, no network access, does not read or print hook stdin.
// Exit status is the test run's exit status.
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'kiro-logs');
const cli = resolve(root, 'node_modules', '@playwright', 'test', 'cli.js');

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);
const redact = (s) =>
  s
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+\/=-]+/gi, '$1 [REDACTED]')
    .replace(/\b(api[_-]?key|token|secret|password|passwd|authorization)(["']?\s*[:=]\s*)\S+/gi, '$1$2[REDACTED]')
    .replace(/\b(AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/g, '[REDACTED]');

// Loopback only: refuse to run if any base URL setting points off-host (file:// is allowed).
function offLoopback() {
  for (const k of ['BASE_URL', 'PLAYWRIGHT_TEST_BASE_URL']) {
    const v = process.env[k];
    if (!v) continue;
    try {
      const u = new URL(v);
      if (u.protocol !== 'file:' && !LOOPBACK.has(u.hostname)) return k;
    } catch {
      return k;
    }
  }
  return null;
}

let code;
let output;
const bad = offLoopback();
if (bad) {
  code = 2;
  output = `Refused: ${bad} is not a loopback URL. Only localhost, 127.0.0.1 and ::1 are allowed.\n`;
} else if (!existsSync(cli)) {
  code = 2;
  output = 'Refused: local Playwright is not installed (node_modules/@playwright/test). No packages are fetched.\n';
} else {
  const r = spawnSync(process.execPath, [cli, 'test'], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' },
    timeout: 100000,
  });
  code = r.status ?? 1;
  output = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}\n` : ''}`;
}

output = redact(output);
const passed = Number((output.match(/(\d+) passed/) ?? [])[1] ?? 0);
const failed = Number((output.match(/(\d+) failed/) ?? [])[1] ?? 0);
const generatedAt = new Date().toISOString();
const failedTests = [...output.matchAll(/^\s+x\s+\d+\s+(.+?)(?:\s+\(\d[\d.]*m?s\))?$/gm)].map((m) => m[1].trim());
const findings =
  code === 0
    ? []
    : failedTests.length
      ? failedTests.map((t) => ({ severity: 1, label: 'serious', note: `Failing test: ${t}` }))
      : [{ severity: 1, label: 'serious', note: 'Test run failed or was refused; see output.' }];

const header = [
  'GHOST REPORT (generated, transient, report only)',
  `generated: ${generatedAt}`,
  `exit: ${code}  passed: ${passed}  failed: ${failed}`,
  `findings: ${findings.length ? findings.map((f) => `[sev ${f.severity} ${f.label}] ${f.note}`).join('; ') : 'none'}`,
  '---',
].join('\n');
const text = `${header}\n${output}`;

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, 'ghost-report.txt'), text);
writeFileSync(
  resolve(outDir, 'ghost-report.json'),
  JSON.stringify({ label: 'ghost-report', generatedAt, exitCode: code, passed, failed, findings, output }, null, 2),
);

process.stdout.write(text.endsWith('\n') ? text : `${text}\n`);
if (code !== 0) process.stderr.write(`ghost-report: tests failed (exit ${code}); see kiro-logs/ghost-report.txt\n`);
process.exitCode = code;
