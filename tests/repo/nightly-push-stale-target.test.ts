import { describe, expect, it } from 'vitest';
import { secondChancePick, STALE_TARGET_MAX_AGE_MS, type HistoryGit } from '../../tools/ci/nightly-push-history';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const OLD = 'a'.repeat(40);
const PC = 'c'.repeat(40);
const TONIGHT = 'b'.repeat(40);
const NOW = new Date('2026-12-11T09:00:00Z');

const row = (sha: string, state: NightlyStatus['state'], finishedAt: string, unrecorded: NightlyStatus['unrecorded'] = []): string =>
  JSON.stringify({ schema: 1, state, sha, rawId: 'r', startedAt: 's', finishedAt, exit: 0, ranOn: 'pc', failed: [], flaky: [], unrecorded, reason: '' } satisfies NightlyStatus);
const gitOf = (ancestors: string[]): HistoryGit => ({
  env: {},
  repo: '.',
  run: (_c, args) => ({ code: args[0] === 'merge-base' && ancestors.includes(`${args[2] ?? ''}>${args[3] ?? ''}`) ? 0 : 1, stdout: '', stderr: '' }),
});
const hours = (h: number): string => new Date(NOW.getTime() - h * 3_600_000).toISOString();
// Tonight's run is red with a new red, so the chain reaches the last-green pick.
const lines = (ageH: number): string[] => [row(OLD, 'pass', hours(ageH)), row(TONIGHT, 'red', hours(1), [{ file: 'tests/e2e/x.spec.ts', title: 't' }])];

describe('second chance stale target', () => {
  const fwd = [`origin/main>${OLD}`, `origin/main>${PC}`, `${OLD}>${PC}`, `${PC}>main`];
  it('prefers a fresher PC-green sha when the last green run is stale', () => {
    const p = secondChancePick(lines(99), TONIGHT, gitOf(fwd), { now: NOW, pcGreen: PC });
    expect(p.kind).toBe('last-green');
    expect(p.sha).toBe(PC);
  });
  it('refuses with staleTarget when no fresher PC green exists', () => {
    const p = secondChancePick(lines(99), TONIGHT, gitOf(fwd), { now: NOW, pcGreen: null });
    expect(p).toMatchObject({ kind: 'stale', staleTarget: true, sha: OLD });
  });
  it('keeps a fresh last green run', () => {
    const p = secondChancePick(lines(STALE_TARGET_MAX_AGE_MS / 3_600_000 - 1), TONIGHT, gitOf(fwd), { now: NOW, pcGreen: PC });
    expect(p).toMatchObject({ kind: 'last-green', sha: OLD });
  });
});
