import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(p, 'utf8');
const doc = read('docs/PERFORMANCE.md');
const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };

describe('docs/PERFORMANCE.md claims', () => {
  it('names size:check and visual:pacing, and both scripts exist', () => {
    for (const name of ['size:check', 'visual:pacing']) {
      expect(doc, `${name} in doc`).toContain(`pnpm ${name}`);
      expect(pkg.scripts[name], `${name} in package.json`).toBeTruthy();
    }
    expect(pkg.scripts['size:check']).toContain('tools/ci/size-check.ts');
  });

  it('size-check gzips at level 9, keeps LAZY_CHUNKS phaser and sim, and has checkNoTestHook', () => {
    const src = read('tools/ci/size-check.ts');
    expect(doc).toContain('LAZY_CHUNKS');
    expect(src).toContain("LAZY_CHUNKS = ['phaser', 'sim']");
    expect(src).toContain('level: 9');
    expect(doc).toContain('checkNoTestHook');
    expect(src).toContain('export function checkNoTestHook');
    expect(src).toContain('__TTE__');
  });

  it('pins the sim-perf bounds (0.5 ms median, 1000 ticks under 2 s, 7 runs)', () => {
    const src = read('tests/repo/sim-perf.test.ts');
    expect(src).toContain('const TICKS = 1000');
    expect(src).toContain('const RUNS = 7');
    expect(src).toContain('MEDIAN_TICK_MS_BOUND = 0.5');
    expect(src).toContain('THOUSAND_TICKS_MS_BOUND = 2000');
    expect(existsSync('tests/e2e/perf.spec.ts')).toBe(true);
  });

  it('vite.config.ts pins every chunk group the doc names', () => {
    const vite = read('vite.config.ts');
    for (const name of ['phaser', 'core', 'sim', 'defence-view', 'weather-view', 'terrain-view', 'pose-layer', 'clash-view', 'tag-view']) {
      expect(vite, `${name} group`).toContain(`name: '${name}'`);
      expect(doc, `${name} in doc`).toContain(`\`${name}\``);
    }
    expect(vite).toContain('includeDependenciesRecursively: false');
  });

  it('files the doc names exist', () => {
    for (const p of [
      'src/core/menu-index.ts',
      'src/core/lazy-index.ts',
      'src/game/views/pose-layer.ts',
      'src/game/views/pose-math.ts',
      'src/game/views/pose-layer-walk.test.ts',
    ]) {
      expect(existsSync(p), p).toBe(true);
    }
    expect(doc).toContain('src/core/menu-index.ts');
    expect(doc).toContain('src/game/views/pose-layer-walk.test.ts');
  });
});
