import { rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { baselinePathFor, buildBalanceCommand, runBalancePc, BALANCE_REPORT, type BalancePcDeps } from '../../tools/ci/balance-pc';
import type { GateQueue } from '../../tools/ci/pc-gate';
import { scratchDir } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = scratchDir('balance-pc-'); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(o: { ready?: boolean; dirty?: string[] } = {}): { d: BalancePcDeps; lines: string[]; cmds: string[]; submits: string[] } {
  const lines: string[] = [];
  const cmds: string[] = [];
  const submits: string[] = [];
  const queue: GateQueue = {
    ready: () => Promise.resolve(o.ready ?? true),
    submit: (id) => { submits.push(id); return Promise.resolve(`raw-${id}`); },
    poll: () => Promise.resolve(94),
    fetch: () => Promise.resolve(),
    cancel: () => Promise.resolve(),
  };
  return { d: { queue, prepare: (_i, _j, c) => { cmds.push(c); }, dirty: () => o.dirty ?? [], sha: 'a'.repeat(40), dir, newId: () => 'u1', out: (s) => { lines.push(s); } }, lines, cmds, submits };
}

describe('balance:pc', () => {
  it('builds a compare command with --out and no --record', () => {
    const c = buildBalanceCommand(['--ruleset', 'arcade', '--seeds', '4']);
    expect(c).toContain('tools/sim/balance.ts');
    expect(c).toContain(`--out ${BALANCE_REPORT}`);
    expect(c).toContain('arcade');
    expect(c).not.toContain('--record');
  });
  it('maps flags to the baseline file like balance.ts', () => {
    expect(baselinePathFor([])).toContain('baseline.json');
    expect(baselinePathFor(['--ruleset', 'arcade'])).toContain('arcade-baseline.json');
    expect(baselinePathFor(['--ruleset', 'arcade', '--team-size', '2'])).toContain('2v2');
    expect(baselinePathFor(['--baseline', 'x.json'])).toBe('x.json');
  });
  it('exits 90 on a dirty tree without submitting', async () => {
    const { d, submits } = mk({ dirty: ['src/a.ts'] });
    expect(await runBalancePc(['--ruleset', 'arcade'], d)).toBe(90);
    expect(submits).toEqual([]);
  });
  it('exits 94 with no Mac run when the PC is not usable', async () => {
    const { d, lines, submits } = mk({ ready: false });
    expect(await runBalancePc([], d)).toBe(94);
    expect(submits).toEqual([]);
    expect(lines.join('')).toContain('no Mac fallback');
  });
  it('exits 94 when the job was not run, and rejects unknown flags and --record with --seeds', async () => {
    const a = mk();
    expect(await runBalancePc(['--ruleset', 'arcade'], a.d)).toBe(94);
    expect(a.cmds[0]).toContain('--out');
    expect(await runBalancePc(['--bogus'], mk().d)).toBe(2);
    expect(await runBalancePc(['--record', '--seeds', '4'], mk().d)).toBe(2);
  });
});
