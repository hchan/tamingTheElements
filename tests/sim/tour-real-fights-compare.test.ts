import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { runTool } from './tool-cli-run';

let dir = '';
const file = (name: string, rows: readonly object[]): string => {
  const path = join(dir, name);
  writeFileSync(path, JSON.stringify(rows));
  return path;
};
const fight = (team: number, outcome: string, more: object = {}) => ({
  mode: 'tour', player: 'easy', stage: 1, team, seed: 1, outcome, ticks: 500, rounds: 2, timeOvers: 0, quietTicks: 50, ...more,
});

describe('tour-real-fights-compare', () => {
  beforeAll(() => { mkdirSync(resolve('.scratch'), { recursive: true }); dir = mkdtempSync(join(resolve('.scratch'), 'tte-compare-')); });
  afterAll(() => { rmSync(dir, { recursive: true, force: true }); });

  it('refuses a missing or a surplus file argument', () => {
    const a = file('a.json', [fight(0, 'lose')]);
    for (const args of [[a], [a, a, a]]) {
      const r = runTool('tour-real-fights-compare.ts', args);
      expect(r.stderr).toContain('usage:');
      expect(r.status).toBe(2);
    }
  });

  it('refuses a file it cannot use, naming it', () => {
    const good = file('good.json', [fight(0, 'lose')]);
    const broken = join(dir, 'broken.json');
    writeFileSync(broken, '[');
    const object = join(dir, 'object.json');
    writeFileSync(object, '{}');
    for (const [args, why] of [
      [[join(dir, 'absent.json'), good], 'absent.json'],
      [[good, broken], 'cannot read'],
      [[object, good], 'is not a list of rows'],
      [[good, file('none.json', [])], 'no tour or survival rows'],
    ] as const) {
      const r = runTool('tour-real-fights-compare.ts', args);
      expect(r.stderr).toContain(why);
      expect(r.status).toBe(2);
      expect(r.stdout).toBe('');
    }
  });

  it('joins comma-separated parts and gives the win change per stage', () => {
    const before = [file('b1.json', [fight(0, 'lose')]), file('b2.json', [fight(1, 'lose')])].join(',');
    const after = file('after.json', [fight(0, 'win'), fight(1, 'win', { timeOvers: 1 }), fight(0, 'draw', { stage: 2 })]);
    const r = runTool('tour-real-fights-compare.ts', [before, after]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('easy 1 | win 0/2 -> 2/2 diff95=[100,100]pt');
    expect(r.stdout).toContain('before sec med=10 max=10 timeOverPerRound=0.00 fightsWithTimeOver=0');
    expect(r.stdout).toContain('after  sec med=10 max=10 timeOverPerRound=0.25 fightsWithTimeOver=1');
    expect(r.stdout).toContain('easy 2 | after only n=1 win=0');
    expect(r.stdout).toContain('draw/stuck=1/0');
  });

  it('gives a loss of wins as a negative change and leaves out rows of other modes', () => {
    const before = file('n1.json', [fight(0, 'win'), fight(1, 'win')]);
    const after = file('n2.json', [fight(0, 'lose'), fight(1, 'lose'), fight(0, 'win', { mode: 'ladder', player: 'hard' })]);
    const r = runTool('tour-real-fights-compare.ts', [before, after]);
    expect(r.stdout).toContain('easy 1 | win 2/2 -> 0/2 diff95=[-100,-100]pt');
    expect(r.stdout).not.toContain('hard');
  });

  it('counts survival wins per run', () => {
    const run = (round: number, outcome: string) => fight(0, outcome, { mode: 'survival', lead: 'fiara', round });
    const before = file('s1.json', [run(1, 'lose')]);
    const after = file('s2.json', [run(1, 'win'), run(2, 'win'), run(3, 'lose')]);
    const r = runTool('tour-real-fights-compare.ts', [before, after]);
    expect(r.stdout).toContain('survival easy | meanDiff95=[2.0,2.0] wins');
    expect(r.stdout).toContain('after  runs=1 wins mean=2.0');
  });

  it('takes the tour range only from teams that are in both files', () => {
    const before = file('u1.json', [fight(0, 'win')]);
    const after = file('u2.json', [fight(0, 'win'), fight(1, 'win')]);
    expect(runTool('tour-real-fights-compare.ts', [before, after]).stdout).toContain('easy 1 | win 1/1 -> 2/2 diff95=[0,0]pt');
    const other = file('u3.json', [fight(5, 'win')]);
    expect(runTool('tour-real-fights-compare.ts', [before, other]).stdout).toContain('easy 1 | win 1/1 -> 1/1 diff95=n/a');
  });

  it('takes the survival range only from runs that are in both files', () => {
    const run = (seed: number, player = 'easy') => fight(0, 'win', { mode: 'survival', lead: 'fiara', seed, player });
    const before = file('v1.json', [run(1)]);
    const after = file('v2.json', [run(1), run(2), run(1, 'hard')]);
    const r = runTool('tour-real-fights-compare.ts', [before, after]);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('survival easy | meanDiff95=[0.0,0.0] wins');
    expect(r.stdout).toContain('survival hard | after only runs=1 wins mean=1.0');
    expect(r.stdout).not.toMatch(/NaN|undefined/);
  });
});
