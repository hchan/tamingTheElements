import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const doc = readFileSync('docs/DETERMINISM.md', 'utf8');
const read = (p: string): string => readFileSync(p, 'utf8');

describe('DETERMINISM.md claims match the source', () => {
  it('tick rate: TICK_MS is 20 and the doc names it with the 50 Hz claim', () => {
    expect(read('src/core/data/types.ts')).toMatch(/export const TICK_MS = 20;/);
    expect(doc).toContain('at 50 Hz, so one tick is 20 ms (`TICK_MS` in `src/core/data/types.ts`)');
    expect(read('src/game/loop/fixed-step-driver.ts')).toContain('TICK_MS');
  });

  it('RNG stream names match streams.ts', () => {
    const src = read('src/core/rng/streams.ts');
    expect(src).toContain("['combat', 'capture', 'spawn', 'meta', 'cosmetic']");
    expect(doc).toContain('`combat, capture, spawn, meta, cosmetic`');
    expect(src).toContain("['ai.p1', 'ai.p2']");
    expect(doc).toContain('`ai.p1, ai.p2`');
    expect(src).toContain("['ai.arcade.p1', 'ai.arcade.p2']");
    expect(doc).toContain('`ai.arcade.p1, ai.arcade.p2`');
  });

  it('seeding: splitmix32(fnv1a("<seed>:<name>")) and 15 discarded outputs', () => {
    const src = read('src/core/rng/seed.ts');
    expect(src).toContain('const DISCARD = 15;');
    expect(src).toContain('splitmix32(fnv1a(`${String(seed >>> 0)}:${streamName}`))');
    expect(doc).toContain('`splitmix32(fnv1a("<seed>:<name>"))`');
    expect(doc).toContain('the first 15 outputs are discarded');
    expect(read('src/core/rng/sfc32.ts')).toContain('MAX_INT_RANGE = 2097152');
    expect(doc).toContain('`n <= 2^21`');
  });

  it('allowed Math members equal the eslint allowedMath list', () => {
    const m = /const allowedMath = \[(.*?)\];/.exec(read('eslint.config.js'));
    const names = [...(m?.[1] ?? '').matchAll(/'(\w+)'/g)].map((x) => x[1] as string);
    expect(names.length).toBeGreaterThan(5);
    const para = /Allowed in `src\/core`:(.*?)These are exactly/s.exec(doc)?.[1] ?? '';
    for (const n of names) expect(para, n).toContain(n);
  });

  it('banned Math members and globals in the doc are banned in eslint.config.js', () => {
    const cfg = read('eslint.config.js');
    for (const n of ['sin', 'cos', 'tan', 'atan2', 'exp', 'log', 'pow', 'cbrt', 'hypot', 'random']) {
      expect(cfg).toContain(`'${n}',`);
    }
    for (const g of [
      'Date',
      'performance',
      'setTimeout',
      'crypto',
      'globalThis',
      'Reflect',
      'WeakRef',
      'FinalizationRegistry',
      'queueMicrotask',
      'Intl',
    ]) {
      expect(cfg).toContain(`'${g}',`);
      expect(doc).toContain(g);
    }
    expect(cfg).toContain("BinaryExpression[operator='**']");
  });

  it('enforcing tests and helpers named in the doc exist', () => {
    for (const p of [
      'tests/lint/core-bans.test.ts',
      'tests/lint/fixtures',
      'src/core/math/compare.ts',
      'tools/gen/record-golden.ts',
      'tests/fixtures/replays',
      'docs/adr/0003-sfc32-rng-streams.md',
      'docs/adr/0004-no-transcendentals-in-core.md',
    ]) {
      expect(existsSync(p), p).toBe(true);
    }
  });

  it('SIM_VERSION lives in src/core/version.ts and goldens regenerate via golden:record', () => {
    expect(read('src/core/version.ts')).toMatch(/export const SIM_VERSION = \d+;/);
    expect(doc).toContain('bump `SIM_VERSION` in `src/core/version.ts`');
    const pkg = JSON.parse(read('package.json')) as { scripts: Record<string, string> };
    expect(pkg.scripts['golden:record']).toBe('tsx tools/gen/record-golden.ts');
    expect(doc).toContain('`pnpm golden:record` (`tools/gen/record-golden.ts`)');
  });
});
