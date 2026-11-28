import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseArgs } from '../../tools/ci/merge-queue';
import { cheapCheckSteps, flagExists, isFrozen, OPTIMISTIC_FLAG, postMergeMode } from '../../tools/ci/merge-queue-pure';

const safe = ['src/ui/menu.ts', 'docs/x.md'];
const base = { flagOn: true, frozen: false, fix: false, changed: safe };

describe('optimistic merge switch', () => {
  it('flag file absent means full gate (old behaviour), present means optimistic', () => {
    const d = mkdtempSync(join(tmpdir(), 'tte-opt-'));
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
  it('reads the freeze from pc-gate-status.json; missing or broken file is not frozen', () => {
    const d = mkdtempSync(join(tmpdir(), 'tte-frz-'));
    expect(isFrozen(d)).toBe(false);
    mkdirSync(join(d, 'tte-gate'));
    writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), 'not json');
    expect(isFrozen(d)).toBe(false);
    writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ freeze: { on: false, reason: '' } }));
    expect(isFrozen(d)).toBe(false);
    writeFileSync(join(d, 'tte-gate', 'pc-gate-status.json'), JSON.stringify({ freeze: { on: true, reason: 'red' } }));
    expect(isFrozen(d)).toBe(true);
  });
  it('cheap check is typecheck plus eslint of existing changed source files', () => {
    expect(cheapCheckSteps(['a.ts', 'gone.ts', 'b.md'], (p) => p !== 'gone.ts')).toEqual([['pnpm', 'typecheck'], ['pnpm', 'depcruise'], ['pnpm', 'exec', 'eslint', 'a.ts']]);
    expect(cheapCheckSteps(['b.md'], () => true)).toEqual([['pnpm', 'typecheck'], ['pnpm', 'depcruise']]);
  });
  it('parses --fix', () => {
    expect(parseArgs(['--fix', 'b', 's'])?.fix).toBe(true);
    expect(parseArgs(['b', 's'])?.fix).toBe(false);
  });
});
