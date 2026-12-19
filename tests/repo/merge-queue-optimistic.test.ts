import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { scratchDir } from './helpers/scratch-root';
import { parseArgs } from '../../tools/ci/merge-queue';
import { cheapCheckSteps, ratchetTestsFor, flagExists, isFrozen, OPTIMISTIC_FLAG, postMergeMode } from '../../tools/ci/merge-queue-pure';

const dirs: string[] = [];
const mk = (p: string): string => { const d = scratchDir(p); dirs.push(d); return d; };
afterEach(() => { dirs.splice(0).forEach((d) => { rmSync(d, { recursive: true, force: true }); }); });

const safe = ['src/ui/menu.ts', 'docs/x.md'];
const base = { flagOn: true, frozen: false, fix: false, changed: safe };

describe('optimistic merge switch', () => {
  it('flag file absent means full gate (old behaviour), present means optimistic', () => {
    const d = mk('tte-opt-');
    expect(flagExists(d)).toBe(false);
    expect(postMergeMode({ ...base, flagOn: false }).mode).toBe('full');
    mkdirSync(join(d, '.claude'));
    writeFileSync(join(d, OPTIMISTIC_FLAG), '');
    expect(flagExists(d)).toBe(true);
    expect(postMergeMode(base).mode).toBe('optimistic');
  });
  it.each(['src/core/sim.ts', 'tests/fixtures/balance/baseline.json', 'tools/ci/gate.ts', '.claude/x.md', 'package.json', 'src/game/net/a.ts'])(
    'risk path %s still gets the cheap check (lane is info only)',
    (p) => {
      const m = postMergeMode({ ...base, changed: [...safe, p] });
      expect(m.mode).toBe('optimistic');
      expect(m.reason).toContain(p);
    },
  );
  it('a freeze, --fix or both on a risky diff still give optimistic when the flag is on', () => {
    expect(postMergeMode({ ...base, frozen: true }).mode).toBe('optimistic');
    expect(postMergeMode({ ...base, fix: true }).mode).toBe('optimistic');
    expect(postMergeMode({ ...base, fix: true, frozen: true, changed: ['src/core/sim.ts'] }).mode).toBe('optimistic');
  });
  it('reads the freeze from pc-gate-status.json; missing is not frozen (silent), corrupt fails closed with one stderr line', () => {
    const d = mk('tte-frz-');
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(isFrozen(d)).toBe(false);
      expect(err).not.toHaveBeenCalled();
      mkdirSync(join(d, 'tte-gate'));
      writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), 'not json');
      expect(isFrozen(d)).toBe(true);
      const lines = err.mock.calls.map((c) => String(c[0]));
      expect(lines.length).toBeGreaterThan(0);
      expect(lines[0]).toContain('pc-gate-status.json');
      writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ freeze: { on: false, reason: '' } }));
      expect(isFrozen(d)).toBe(false);
      writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ freeze: { on: true, reason: 'red' } }));
      expect(isFrozen(d)).toBe(true);
    } finally {
      err.mockRestore();
    }
  });
  it('cheap check is typecheck plus eslint of existing changed source files', () => {
    expect(cheapCheckSteps(['src/a.ts', 'src/gone.ts', 'b.md'], (p) => p !== 'src/gone.ts').slice(0, 3)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'depcruise'], ['pnpm', 'exec', 'eslint', 'src/a.ts']]);
    expect(cheapCheckSteps(['b.md'], () => true)).toEqual([['pnpm', 'typecheck']]);
  });
  it('cheap check adds only the repo ratchets relevant to the changed paths', () => {
    expect(ratchetTestsFor(['tests/e2e/x.spec.ts'])).toEqual(expect.arrayContaining(['tests/repo/e2e-raw-waits.test.ts', 'tests/repo/e2e-screenshot-paths.test.ts', 'tests/repo/test-tiers.test.ts']));
    expect(ratchetTestsFor(['src/game/a.ts'])).toEqual(['tests/repo/file-size.test.ts', 'tests/repo/tte-hook-guard.test.ts']);
    expect(ratchetTestsFor(['docs/REPO-MAP.md'])).toEqual(['tests/repo/repo-map.test.ts']);
    expect(ratchetTestsFor(['docs/x.md', 'tools/a.ts'])).toEqual([]);
    expect(ratchetTestsFor(['ideas/done/a.md'])).toEqual(['tests/repo/ideas-links.test.ts', 'tests/repo/ideas-queue.test.ts', 'tests/repo/e2e-idea-paths.test.ts', 'tests/repo/docs-idea-paths.test.ts']);
    const dur = ratchetTestsFor(['tools/ci/e2e-durations.json']);
    expect(dur).toEqual(expect.arrayContaining(['tests/repo/touched-specs.test.ts', 'tests/repo/e2e-p0.test.ts']));
    expect(new Set(dur).size).toBe(dur.length);
    expect(ratchetTestsFor(['tools/ci/e2e-durations.json', 'tests/e2e/x.spec.ts'])).toEqual([...new Set(ratchetTestsFor(['tools/ci/e2e-durations.json', 'tests/e2e/x.spec.ts']))]);
    expect(ratchetTestsFor(['tools/ci/owed-reruns.json'])).toContain('tests/repo/owed-reruns.test.ts');
    expect(ratchetTestsFor(['tests/e2e/x.spec.ts'])).toContain('tests/repo/touched-specs.test.ts');
    const steps = cheapCheckSteps(['tests/e2e/x.spec.ts'], () => false);
    expect(steps[steps.length - 1]).toEqual(expect.arrayContaining(['vitest', '--project', 'repo', 'tests/repo/test-tiers.test.ts']));
  });
  it('parses --fix', () => {
    expect(parseArgs(['--fix', 'b', 's'])?.fix).toBe(true);
    expect(parseArgs(['b', 's'])?.fix).toBe(false);
  });
});
