import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/** Claims in docs/PERFORMANCE.md match the repo (source-text based, nothing spawned). */
const root = resolve(import.meta.dirname, '../..');
const read = (p: string): string => readFileSync(resolve(root, p), 'utf8');
const doc = read('docs/PERFORMANCE.md');
const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

describe('docs/PERFORMANCE.md claims', () => {
  it('states seven checks and its gate table lists seven rows', () => {
    expect(doc).toContain('Seven checks keep the game fast');
    const table = doc.slice(doc.indexOf('| Gate |'), doc.indexOf('## How each is measured'));
    const rows = table.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| Gate') && !l.startsWith('| ---'));
    expect(rows).toHaveLength(7);
  });
  it('the size:check script runs tools/ci/size-check.ts and that file exists', () => {
    expect(scripts['size:check']).toBe('tsx tools/ci/size-check.ts');
    expect(existsSync(resolve(root, 'tools/ci/size-check.ts'))).toBe(true);
  });
  it('the tests it cites for sim speed and frame time exist', () => {
    expect(doc).toContain('tests/repo/sim-perf.test.ts');
    expect(doc).toContain('tests/e2e/perf.spec.ts');
    expect(existsSync(resolve(root, 'tests/repo/sim-perf.test.ts'))).toBe(true);
    expect(existsSync(resolve(root, 'tests/e2e/perf.spec.ts'))).toBe(true);
  });
  it('the sim bounds (0.5 ms median tick, 2 s per 1000 ticks) match sim-perf', () => {
    const src = read('tests/repo/sim-perf.test.ts');
    expect(doc).toContain('median tick under 0.5 ms; 1000 ticks under 2 s');
    expect(src).toContain('MEDIAN_TICK_MS_BOUND = 0.5');
    expect(src).toContain('THOUSAND_TICKS_MS_BOUND = 2000');
  });
  it('the allocation check covers 20000 ticks', () => {
    expect(doc).toContain('over 20000 ticks');
    expect(read('tests/repo/sim-perf.test.ts')).toContain('over 20000 ticks');
  });
  it('the frame time bound (250 ms) matches the e2e perf spec', () => {
    const spec = read('tests/e2e/perf.spec.ts');
    expect(doc).toContain('average frame under 250 ms');
    expect(spec).toContain('toBeLessThan(250)');
    expect(spec).toContain('d > 250');
  });
  it('the menu load bounds (3.5 MB, 10 s) match the e2e perf spec', () => {
    const spec = read('tests/e2e/perf.spec.ts');
    expect(doc).toContain('under 3.5 MB transferred');
    expect(doc).toContain('interactive under 10 s');
    expect(spec).toContain('toBeLessThan(3_500_000)');
    expect(spec).toContain('toBeLessThan(10_000)');
  });
  it('size-check treats phaser and sim as the lazy chunks and has a checkNoTestHook rule', () => {
    const src = read('tools/ci/size-check.ts');
    expect(doc).toContain('`LAZY_CHUNKS`');
    expect(src).toContain("const LAZY_CHUNKS = ['phaser', 'sim'] as const;");
    expect(doc).toContain('`checkNoTestHook`');
    expect(src).toContain('export function checkNoTestHook');
  });
  it('the core entry files it names exist', () => {
    expect(existsSync(resolve(root, 'src/core/menu-index.ts'))).toBe(true);
    expect(existsSync(resolve(root, 'src/core/lazy-index.ts'))).toBe(true);
    expect(doc).toContain('src/core/menu-index.ts');
    expect(doc).toContain("import('@core/lazy-index')");
  });
  it('every view chunk the doc pins is a named group in vite.config.ts', () => {
    const vite = read('vite.config.ts');
    for (const name of ['defence-view', 'weather-view', 'terrain-view', 'pose-layer', 'clash-view', 'tag-view']) {
      expect(doc).toContain('`' + name + '`');
      expect(vite).toContain(`name: '${name}'`);
    }
  });
  it('the chunks it names for the menu split (phaser, core, sim) are pinned in vite.config.ts', () => {
    const vite = read('vite.config.ts');
    for (const name of ['phaser', 'core', 'sim']) expect(vite).toContain(`name: '${name}'`);
    expect(doc).toContain('build.rolldownOptions.output.codeSplitting.groups');
  });
});
