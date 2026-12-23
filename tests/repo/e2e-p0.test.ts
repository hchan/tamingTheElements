import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { BUDGET_SEC, estimateSec, p0Grep, specsOfTiers } from '../../tools/ci/e2e-p0';
import { loadTiers } from '../../tools/ci/test-tiers';
import { listSpecs, loadDurations } from '../../tools/ci/touched-specs';

const data = loadTiers();
const all = listSpecs();
const p0 = specsOfTiers(all, data);
const re = new RegExp(p0Grep(p0));

describe('tools/ci/e2e-p0.ts', () => {
  it('selects every P0 file and nothing from P2', () => {
    const named = Object.entries(data.files)
      .filter(([, t]) => t === 'P0')
      .map(([f]) => f);
    expect(p0.length).toBeGreaterThan(0);
    expect(p0.map((s) => s.split('/').pop()).sort()).toEqual(named.filter((f) => all.some((s) => s.endsWith(f))).sort());
    for (const f of p0) expect(re.test(`${f} › some test`)).toBe(true);
    const p2 = all.find((s) => data.files[s.split('/').pop() as string] === 'P2') as string;
    expect(re.test(`${p2} › some test`)).toBe(false);
  });
  it('matches @smoke titles', () => {
    expect(re.test('x.spec.ts › boots @smoke')).toBe(true);
  });
  it('estimates 470-710 s and fits the budget', () => {
    const sec = estimateSec(p0, loadDurations());
    // re-pinned 2026-12-23 after the durations refresh 23e2ebb (raw-20261223-141947-full-68fff0); was 760-1140 (12-21), 525-790 (12-01)
    // (estimate 589 s, band about +-20 %)
    expect(sec).toBeGreaterThanOrEqual(470);
    expect(sec).toBeLessThanOrEqual(710);
    expect(sec).toBeLessThan(BUDGET_SEC);
  });
});

describe('tools/ci/e2e-p0.ts argv', () => {
  it('exits 2 on an unknown flag next to --dry-run', () => {
    const r = spawnSync('corepack', ['pnpm', 'exec', 'tsx', 'tools/ci/e2e-p0.ts', '--dry-run', '--foo'], { encoding: 'utf8', timeout: 180_000 });
    expect(r.status).toBe(2);
  });
});
