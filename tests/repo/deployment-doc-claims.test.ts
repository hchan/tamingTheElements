import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..', '..');
const read = (p: string): string => readFileSync(join(root, p), 'utf8');
const deploy = read('docs/DEPLOYMENT.md');
const branching = read('docs/BRANCHING.md');
const ci = read('.github/workflows/ci.yml');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/DEPLOYMENT.md claims match the repo', () => {
  it('ci.yml triggers on cron and dispatch only, never push', () => {
    const on = /^on:\n([\s\S]*?)\n\S/m.exec(ci)?.[1] ?? '';
    expect(on).toMatch(/schedule:/);
    expect(on).toMatch(/workflow_dispatch:/);
    expect(on).not.toMatch(/^\s*(push|pull_request):/m);
    expect(on).toContain("cron: '0 14 * * *'");
    expect(deploy).toContain('cron `0 14 * * *`');
    expect(deploy).toMatch(/never on push/);
    expect(deploy).not.toMatch(/\| push to `main`/);
  });
  it('quotes the Pages jobs and they exist in ci.yml', () => {
    for (const job of ['check', 'coverage', 'browser', 'pages-build', 'deploy']) {
      expect(ci).toMatch(new RegExp(`^  ${job}:$`, 'm'));
      expect(deploy).toContain(`\`${job}\``);
    }
    expect(ci).toContain('needs: [check, coverage, browser]');
    expect(deploy).toContain('long-gate-verdict');
  });
  it('base path: VITE_BASE in vite.config.ts and in the Pages build', () => {
    expect(read('vite.config.ts')).toContain("base: process.env.VITE_BASE ?? '/'");
    expect(ci).toContain('VITE_BASE: /${{ github.event.repository.name }}/');
    expect(deploy).toContain('`/tamingTheElements/`');
  });
  it('every pnpm script it names exists in package.json', () => {
    for (const s of ['dev', 'build', 'preview', 'e2e:pages', 'ci:local', 'deploy:pages', 'size:check', 'test:browser', 'test:coverage']) {
      expect(pkg.scripts[s], s).toBeDefined();
      expect(deploy).toContain(s);
    }
  });
  it('workflow file it names exists', () => {
    expect(readdirSync(join(root, '.github/workflows'))).toContain('ci.yml');
    expect(deploy).toContain('.github/workflows/ci.yml');
  });
});

describe('docs/BRANCHING.md claims match the repo', () => {
  it('states the no-ff merge subject rule and the push-slot dispatch exists', () => {
    expect(branching).toContain('git merge --no-ff <branch>');
    expect(branching).toContain('Merge <what it does> (<WP id>)');
    expect(branching).toContain('dispatchPages');
    expect(read('tools/ci/push-slot.ts')).toContain('dispatchPages');
    expect(read('tools/ci/long-gate-verdict.ts').length).toBeGreaterThan(0);
  });
});
