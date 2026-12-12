import { describe, expect, it } from 'vitest';
import { dropSupersededRedBlockers, type PushBlockRow } from '../../tools/ci/nightly-pc-gate';
import { morningReport } from '../../tools/ci/nightly-fix-logic-report';
import type { FixStatus } from '../../tools/ci/nightly-fix-logic';

const A = 'a'.repeat(40), B = 'b'.repeat(40), C = 'c'.repeat(40);
const line = (sha: string): string => `open PC gate red ${sha.slice(0, 7)} (run r1) is in the push range and not flaky; no push until a green gate follows it`;
const row = (kind: string, verdict: string, sha: string): PushBlockRow => ({ kind, verdict, sha, runId: 'r', machine: 'pc' });
/** B descends from A; C does not. */
const anc = (x: string, y: string): boolean => x === A && y === B;

describe('stale PC gate red blockers in the stored status', () => {
  it('a red at A with a green at descendant B is cleared', () => {
    expect(dropSupersededRedBlockers([line(A)], [row('gate', 'red', A), row('gate', 'ok', B)], anc)).toEqual([]);
  });
  it('a red at A with a green only at a non-descendant keeps the blocker, and other lines pass through', () => {
    expect(dropSupersededRedBlockers([line(A), 'other'], [row('gate', 'red', A), row('gate', 'ok', C)], anc)).toEqual([line(A), 'other']);
  });
  it('a Mac green does not clear it', () => {
    expect(dropSupersededRedBlockers([line(A)], [row('gate', 'red', A), { ...row('gate', 'ok', B), machine: 'mac' }], anc)).toEqual([line(A)]);
  });
  it('morningReport prunes the stored fix blockers with pruneBlockers', () => {
    const fix = { schema: 1, sha: A, state: 'red-unfixed', pushed: false, finishedAt: '2026-12-12T07:00:00.000Z', results: [], blockers: [line(A)] } as unknown as FixStatus;
    const prune = (bs: readonly string[]): string[] => dropSupersededRedBlockers(bs, [row('gate', 'red', A), row('gate', 'ok', B)], anc);
    expect(morningReport({ status: undefined, fix, push: undefined, nowMs: 0 }).join('\n')).toContain('blocked: open PC gate red');
    expect(morningReport({ status: undefined, fix, push: undefined, nowMs: 0, pruneBlockers: prune }).join('\n')).not.toContain('open PC gate red');
  });
});
