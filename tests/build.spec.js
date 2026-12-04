import { test, expect } from '@playwright/test';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { SUB, expectAxeClean } from './helpers.js';

function* walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) yield* walk(p);
    else yield p;
  }
}

test.describe('static build (served from /kiroween2026/ subpath)', () => {
  test('dist contains the portal, template, apps and license only', () => {
    for (const f of ['index.html', 'LICENSE', 'template/template.css', 'template/template.js', 'template/xray.js', 'template/a11y-name.js', 'template/index.html', 'apps/clinic-booking/index.html', 'apps/haunted-quiz/index.html']) {
      expect(existsSync(join('dist', f)), f).toBe(true);
    }
    for (const f of ['node_modules', 'tests', 'kiro-logs', 'board_v1', '.kiro', 'package.json']) {
      expect(existsSync(join('dist', f)), f).toBe(false);
    }
  });

  test('shipped files use relative URLs only', () => {
    for (const f of walk('dist')) {
      if (!/\.(html|css|js)$/.test(f)) continue;
      const text = readFileSync(f, 'utf8');
      expect(text, f).not.toMatch(/\b(href|src)\s*=\s*["'](\/|[a-z][a-z0-9+.-]*:)/i);
      expect(text, f).not.toMatch(/https?:\/\//);
    }
  });

  test('portal and both apps work under the subpath and only request subpath URLs', async ({ page }) => {
    const requested = [];
    const failed = [];
    page.on('response', (r) => {
      requested.push(new URL(r.url()).pathname);
      if (r.status() >= 400) failed.push(r.url());
    });
    await page.goto(SUB);
    await expectAxeClean(page);
    await page.getByRole('link', { name: 'Open the Clinic Booking demo' }).click();
    await expect(page).toHaveURL(`${SUB}apps/clinic-booking/index.html`);
    await expect(page.getByRole('heading', { level: 1, name: 'Clinic Booking' })).toBeVisible();
    await expect(page.getByRole('radio')).toHaveCount(2);
    await page.goBack();
    await page.getByRole('link', { name: 'Open the Haunted Quiz demo' }).click();
    await expect(page).toHaveURL(`${SUB}apps/haunted-quiz/index.html`);
    await expect(page.getByRole('radio')).toHaveCount(4);
    await page.goBack();
    await page.getByRole('link', { name: 'Open the template skeleton' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Template skeleton' })).toBeVisible();
    expect(failed).toEqual([]);
    for (const p of requested) expect(p.startsWith('/kiroween2026/'), p).toBe(true);
  });

  test('package scripts exist: test, build, ghost-report', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
    expect(pkg.scripts.test).toBeTruthy();
    expect(pkg.scripts.build).toBe('node scripts/build.mjs');
    expect(pkg.scripts['ghost-report']).toBe('node scripts/ghost-report.mjs');
  });

  test('generated output and transient evidence are git-ignored', () => {
    const ig = readFileSync('.gitignore', 'utf8');
    for (const p of ['dist/', 'kiro-logs/ghost-report.*', 'kiro-logs/*.jsonl', 'node_modules/', 'test-results/']) {
      expect(ig, p).toContain(p);
    }
  });

  test('no auto-fix hooks: hooks only run commands that report', () => {
    const hooks = JSON.parse(readFileSync('.kiro/hooks/on-save-test.json', 'utf8')).hooks;
    for (const h of hooks) {
      expect(h.action.type).toBe('command');
      expect(h.action.command).not.toMatch(/--fix|--write|prettier|eslint|askAgent/i);
    }
  });
});
