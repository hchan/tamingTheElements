import { describe, expect, it } from 'vitest';
import { cheapOpenRed, importantFiles, loadInputs, restFiles, totalSec } from '../../tools/ci/e2e-nightly-set.ts';

const i = loadInputs();
const important = importantFiles(i);
const rest = restFiles(i);

describe('nightly e2e set', () => {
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

  it('includes an open cheap known-red file and leaves roster24-shot out', () => {
    expect(i.config.redMaxSec).toBe(120);
    const cheap = cheapOpenRed(i);
    expect(cheap.length).toBeGreaterThan(0);
    for (const f of cheap) expect(important).toContain(f);
    expect(important).not.toContain('roster24-shot.spec.ts');
    expect(rest).toContain('roster24-shot.spec.ts');
  });
});
