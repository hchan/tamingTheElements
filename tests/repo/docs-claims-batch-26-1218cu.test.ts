import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = resolve(__dirname, '..', '..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const deployment = read('docs/DEPLOYMENT.md');
const performance = read('docs/PERFORMANCE.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
const ci = read('.github/workflows/ci.yml');

describe('DEPLOYMENT.md claims', () => {
  it('documents the cron that ci.yml carries', () => {
    expect(deployment).toContain('cron `0 14 * * *`');
    expect(ci).toContain("cron: '0 14 * * *'");
  });
  it('ci.yml has manual dispatch with the ignore_long_gate input', () => {
    expect(ci).toContain('workflow_dispatch:');
    expect(ci).toContain('ignore_long_gate');
    expect(deployment).toContain('`ignore_long_gate`');
  });
  it('pages online URL comes from the VITE_ONLINE_URL repo variable', () => {
    expect(ci).toContain('VITE_ONLINE_URL: ${{ vars.VITE_ONLINE_URL }}');
    expect(existsSync(resolve(root, 'tests/repo/ci-pages-online-url.test.ts'))).toBe(true);
  });
  it('npm scripts named in the doc exist', () => {
    for (const s of ['dev', 'build', 'preview', 'e2e:pages', 'ci:local', 'deploy:pages', 'size:check']) {
      expect(pkg.scripts[s], s).toBeTruthy();
    }
  });
  it('cited tools exist and export the cited symbols', () => {
    expect(existsSync(resolve(root, 'tools/ci/long-gate-verdict.ts'))).toBe(true);
    expect(read('tools/ci/push-slot.ts')).toContain('dispatchPages');
    expect(read('tools/ci/deploy-pages.ts')).toContain("'TTE_DEPLOY_SCRATCH'");
    expect(read('src/game/net/ws/config.ts')).toContain('parseOnlineUrl');
  });
  it('vite.config.ts reads VITE_BASE with default /', () => {
    expect(read('vite.config.ts')).toContain("process.env.VITE_BASE ?? '/'");
  });
});

describe('PERFORMANCE.md claims', () => {
  it('size-check exports checkNoTestHook', () => {
    expect(read('tools/ci/size-check.ts')).toContain('export function checkNoTestHook');
  });
  it('sim-perf bounds match the doc (0.5 ms median, 1000 ticks under 2 s)', () => {
    const src = read('tests/repo/sim-perf.test.ts');
    expect(src).toMatch(/const TICKS = 1000;/);
    expect(src).toMatch(/MEDIAN_TICK_MS_BOUND = 0\.5;/);
    expect(src).toMatch(/THOUSAND_TICKS_MS_BOUND = 2000;/);
    expect(performance).toContain('median tick under 0.5 ms; 1000 ticks under 2 s');
  });
  it('e2e frame bound is 250 ms', () => {
    const src = read('tests/e2e/perf.spec.ts');
    expect(src).toContain('toBeLessThan(250)');
    expect(src).toContain('d > 250');
    expect(performance).toContain('average frame under 250 ms');
  });
  it('cited source files exist', () => {
    for (const f of [
      'src/core/menu-index.ts',
      'src/core/lazy-index.ts',
      'src/game/views/pose-layer.ts',
      'src/game/views/pose-math.ts',
      'tests/e2e/perf.spec.ts',
    ]) {
      expect(existsSync(resolve(root, f)), f).toBe(true);
    }
  });
  it('visual:pacing script exists', () => {
    expect(pkg.scripts['visual:pacing']).toContain('pacing');
    expect(performance).toContain('pnpm visual:pacing');
  });
  it('vite.config.ts pins a codeSplitting groups config', () => {
    const v = read('vite.config.ts');
    expect(v).toContain('codeSplitting');
    expect(v).toContain('groups');
  });
});
