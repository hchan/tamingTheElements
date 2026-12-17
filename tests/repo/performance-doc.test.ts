import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (p: string): string => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const doc = read('docs/PERFORMANCE.md');

describe('docs/PERFORMANCE.md claims match the code', () => {
  it('lists every size-check rule', () => {
    const src = read('tools/ci/size-check.ts');
    expect(src).toContain('checkMenuIsPhaserFree');
    expect(src).toContain('checkNoTestHook');
    expect(src).toMatch(/LAZY_CHUNKS = \['phaser', 'sim'\]/);
    for (const t of ['checkNoTestHook', '`__TTE__`', 'LAZY_CHUNKS', 'older than `src/`']) expect(doc).toContain(t);
  });

  it('names every code-splitting group of vite.config.ts', () => {
    const vite = read('vite.config.ts');
    const names = [...vite.matchAll(/\{ name: '([a-z-]+)'/g)].map((m) => m[1] ?? '');
    expect(names.length).toBeGreaterThan(6);
    for (const n of names) expect(doc, `chunk ${n}`).toContain(`\`${n}\``);
  });

  it('describes the menu-entry rules the doc lists', () => {
    expect(doc).toContain('src/core/menu-index.ts');
    expect(doc).toContain("import('@core/lazy-index')");
    expect(read('src/core/menu-index.ts')).toContain('docs/PERFORMANCE.md');
    expect(read('src/core/lazy-index.ts')).toContain('RandomBot');
  });

  it('quotes the e2e thresholds', () => {
    const e2e = read('tests/e2e/perf.spec.ts');
    for (const t of ['toBeLessThan(250)', 'toBeLessThan(3_500_000)', 'toBeLessThan(10_000)', 'FRAME_PROBE(120, 8000)']) expect(e2e).toContain(t);
    for (const t of ['under 250 ms', 'under 3.5 MB', 'under 10 s', 'six independent windows of 120']) expect(doc).toContain(t);
  });

  it('quotes the sim-perf bounds', () => {
    const sp = read('tests/repo/sim-perf.test.ts');
    expect(sp).toContain('MEDIAN_TICK_MS_BOUND = 0.5');
    expect(sp).toContain('THOUSAND_TICKS_MS_BOUND = 2000');
    expect(doc).toContain('median tick under 0.5 ms');
  });
});
