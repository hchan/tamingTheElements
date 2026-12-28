import { describe, expect, it } from 'vitest';
import { containsNewRed, secondChancePick, type HistoryGit } from '../../tools/ci/nightly-push-history';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const OLD = 'a'.repeat(40);
const PC = 'c'.repeat(40);
const TONIGHT = 'b'.repeat(40);
const NOW = new Date('2026-12-11T09:00:00Z');
const hours = (h: number): string => new Date(NOW.getTime() - h * 3_600_000).toISOString();
const row = (sha: string, state: NightlyStatus['state'], finishedAt: string, unrecorded: NightlyStatus['unrecorded'] = []): string =>
  JSON.stringify({ schema: 1, state, sha, rawId: 'r', startedAt: 's', finishedAt, exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded, reason: '' } satisfies NightlyStatus);
const lines = (ageH: number): string[] => [row(OLD, 'pass', hours(ageH)), row(TONIGHT, 'red', hours(1), [{ file: 'tests/e2e/x.spec.ts', title: 't' }])];
const gitOf = (ancestors: string[], pcAgeH: number): HistoryGit => ({
  env: {},
  repo: '.',
  run: (_c, args) =>
    args[0] === 'show'
      ? { code: 0, stdout: String(Math.floor((NOW.getTime() - pcAgeH * 3_600_000) / 1000)), stderr: '' }
      : { code: args[0] === 'merge-base' && ancestors.includes(`${args[2] ?? ''}>${args[3] ?? ''}`) ? 0 : 1, stdout: '', stderr: '' },
});
const fwd = [`origin/main>${OLD}`, `origin/main>${PC}`, `${OLD}>${PC}`, `${PC}>main`];

describe('PC green preference over a young failing target', () => {
  it('picks the PC green when the target is 20 h old', () => {
    const p = secondChancePick(lines(20), TONIGHT, gitOf(fwd, 5), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: PC });
  });
  it('keeps the old target when the PC green is older than 48 h', () => {
    const p = secondChancePick(lines(20), TONIGHT, gitOf(fwd, 60), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: OLD });
  });
  it('keeps the old target when the PC green is not on main', () => {
    const p = secondChancePick(lines(20), TONIGHT, gitOf(fwd.filter((x) => x !== `${PC}>main`), 5), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: OLD });
  });
  it('keeps the old target when the PC green does not descend it', () => {
    const p = secondChancePick(lines(20), TONIGHT, gitOf(fwd.filter((x) => x !== `${OLD}>${PC}`), 5), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: OLD });
  });
  // 2026-12-27: 9561c99 passed the PC gate, then its full browser run had a new red; the PC-green preference pushed it anyway.
  it('never picks a PC green whose own full run had new reds', () => {
    const l = [row(OLD, 'pass', hours(7)), row(PC, 'red', hours(1), [{ file: 'tests/e2e/x.spec.ts', title: 't' }])];
    expect(secondChancePick(l, PC, gitOf(fwd, 2), { now: NOW, pcGreen: PC })).toMatchObject({ kind: 'last-green', sha: OLD });
  });
  it('never picks a PC green that contains the red commit', () => {
    const p = secondChancePick(lines(20), TONIGHT, gitOf([...fwd, `${TONIGHT}>${PC}`], 5), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: OLD });
  });
  it('containsNewRed forgets a red once a later full run is clean', () => {
    const l = [...lines(20), row(PC, 'pass', hours(0))];
    expect(containsNewRed(l, PC, () => true)).toBe(false);
    expect(containsNewRed(lines(20), PC, () => true)).toBe(true);
  });
});
