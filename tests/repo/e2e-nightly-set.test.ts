import { describe, expect, it } from 'vitest';
import { missingDurationsWarning as touchedWarning } from '../../tools/ci/touched-specs';
import { DEFAULT_SPEC_SEC, hasSmokeTag, cheapOpenRed, missingDurationsWarning, secOf, importantFiles, loadInputs, restFiles, totalSec, type Inputs } from '../../tools/ci/e2e-nightly-set';

const i = loadInputs();
const important = importantFiles(i);
const rest = restFiles(i);

describe('nightly e2e set', () => {
  it('detects only real @smoke tags, not comments saying "no @smoke"', () => {
    expect(hasSmokeTag("// Long gate (visual, no @smoke).\n/* not @smoke\n either */\ntest('a', () => {});")).toBe(false);
    expect(hasSmokeTag("test('boots @smoke', () => {});")).toBe(true);
    expect(hasSmokeTag("test('x', { tag: '@smoke' }, () => {});")).toBe(true);
    expect(hasSmokeTag("const u = 'http://x'; test('y @smoke', () => {}); // c")).toBe(true);
    expect(hasSmokeTag("const u = 'http://x'; // no @smoke")).toBe(false);
    expect(i.smokeFiles).not.toContain('status-ring.spec.ts');
  });

  it('includes every P0 file and every @smoke file', () => {
    const p0 = i.specs.filter((f) => i.tiers.files[f] === 'P0');
    expect(p0.length).toBeGreaterThan(0);
    expect(i.smokeFiles.length).toBeGreaterThan(0);
    for (const f of [...p0, ...i.smokeFiles]) expect(important, f).toContain(f);
  });

  it('splits the specs: no overlap, full cover', () => {
    expect(important.filter((f) => rest.includes(f))).toEqual([]);
    expect([...important, ...rest].sort()).toEqual([...i.specs].sort());
  });

  it('each path used as a Playwright filter matches only itself', () => {
    const paths = i.specs.map((f) => `tests/e2e/${f}`);
    for (const p of paths) {
      const re = new RegExp(p);
      expect(
        paths.filter((q) => q.includes(p) || re.test(q)),
        p,
      ).toEqual([p]);
    }
  });

  it('important fits the budget', () => {
    const sec = totalSec(i.durations, important);
    expect(sec, `important = ${String(important.length)} files, ${String(sec)} s`).toBeLessThanOrEqual(i.config.budgetSec);
  });

  it('includes an open cheap known-red file', () => {
    const cheap = cheapOpenRed(i);
    for (const f of cheap) expect(important).toContain(f);
  });

  it('pulls no P2 known-red spec into the important set (they run in the weekly rest run)', () => {
    expect(i.config.redMaxSec).toBe(0);
    expect(cheapOpenRed(i)).toEqual([]);
    // perf.spec.ts stays: its "menu loads without Phaser" test is a P0 title override.
    for (const f of ['arcade-defence.spec.ts', 'arcade-trap.spec.ts']) {
      expect(important, f).not.toContain(f);
      expect(rest, f).toContain(f);
    }
  });

  describe('redMaxSec rule (injected inputs)', () => {
    const inj = (p1: string[] = []): Inputs => ({
      specs: ['cheap.spec.ts', 'costly.spec.ts', 'costlyp1.spec.ts'],
      smokeFiles: [],
      tiers: {
        schema: 1,
        defaultTier: 'P2',
        files: Object.fromEntries(p1.map((f) => [f, 'P1' as const])),
        overrides: [],
        titleRules: [],
      },
      red: ['cheap', 'costly', 'costlyp1'].map((n) => ({ file: `tests/e2e/${n}.spec.ts`, status: 'open', kind: 'e2e' })),
      durations: { specs: { 'cheap.spec.ts': { sec: 100 }, 'costly.spec.ts': { sec: 428 }, 'costlyp1.spec.ts': { sec: 428 } } },
      config: { budgetSec: 4800, redMaxSec: 120, extra: [], exclude: [] },
    });

    it('keeps an open red spec over redMaxSec out unless it is P0/P1; one under it is in', () => {
      expect(importantFiles(inj(['costlyp1.spec.ts']))).toEqual(['cheap.spec.ts', 'costlyp1.spec.ts']);
      expect(restFiles(inj(['costlyp1.spec.ts']))).toEqual(['costly.spec.ts']);
    });
  });
});

describe('spec with no e2e-durations entry', () => {
  const d = { specs: { 'a.spec.ts': { sec: 5 } } };
  it('costs the default and a warning names it', () => {
    expect(secOf(d, 'tests/e2e/new.spec.ts')).toBe(DEFAULT_SPEC_SEC);
    expect(missingDurationsWarning(d, ['a.spec.ts', 'new.spec.ts'])).toMatch(/^warning: .*new\.spec\.ts/);
    expect(missingDurationsWarning(d, ['a.spec.ts'])).toBe('');
  });
  it('touched-specs warns about it too', () => {
    expect(touchedWarning(['x.spec.ts'], { specs: {} } as never)).toContain('x.spec.ts');
  });
});
