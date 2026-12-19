import { mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ackNotice, addNotice, findNotice, readNotices, runBriefText } from '../../tools/ci/red-notices';
import type { PcRun } from '../../tools/ci/pc-run';

const scratch = resolve(__dirname, '../../.scratch');
let dir = '';
beforeEach(() => {
  mkdirSync(scratch, { recursive: true });
  dir = mkdtempSync(join(scratch, 'red-notices-ack-'));
  for (const f of ['a.test.ts', 'b.test.ts', 'c.test.ts']) addNotice(dir, { at: new Date('2026-12-19T10:00:00Z'), sha: 'abcdef1234', failed: [f], redmain: false });
});
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const file = (): string => join(dir, 'red-notices.jsonl');
const acked = (): boolean[] => readNotices(dir).map((n) => n.acked);

describe('ackNotice', () => {
  it('acks only the named id', () => {
    expect(ackNotice(dir, 'rn2')).toBe(true);
    expect(acked()).toEqual([false, true, false]);
  });
  it('acks every notice for all', () => {
    expect(ackNotice(dir, 'all')).toBe(true);
    expect(acked()).toEqual([true, true, true]);
  });
  it('returns false and leaves the file untouched on a miss or an already-acked id', () => {
    ackNotice(dir, 'rn1');
    const before = readFileSync(file(), 'utf8');
    const old = new Date('2020-01-01T00:00:00Z');
    utimesSync(file(), old, old);
    expect(ackNotice(dir, 'rn9')).toBe(false);
    expect(ackNotice(dir, 'rn1')).toBe(false);
    expect(readFileSync(file(), 'utf8')).toBe(before);
    expect(statSync(file()).mtimeMs).toBe(old.getTime());
  });
  it('all after all is a miss', () => {
    ackNotice(dir, 'all');
    expect(ackNotice(dir, 'all')).toBe(false);
  });
});

describe('findNotice', () => {
  it('finds by id, acked or not, and misses unknown ids', () => {
    ackNotice(dir, 'rn3');
    expect(findNotice(dir, 'rn1')?.failed).toEqual(['a.test.ts']);
    expect(findNotice(dir, 'rn3')?.acked).toBe(true);
    expect(findNotice(dir, 'nope')).toBeUndefined();
  });
});

describe('runBriefText', () => {
  const run = (over: Partial<PcRun> = {}): PcRun => ({
    runId: 'gate-1', kind: 'gate', sha: '1234567890abcdef', lastGreenSha: 'aaaaaaaaaa', suspect: { from: 'aaaaaaaaaa', to: '1234567890abcdef', count: 4 },
    machine: 'pc', verdict: 'red', code: 7, failing: ['x.test.ts:10', 'y.test.ts:20'], logPath: 'logs/gate-1.log', stage: 'unit', next: 'fix',
    finishedAt: '2026-12-19T10:00:00Z', ...over,
  } as unknown as PcRun);

  it('names the range, count, failing lines, log and stage when a last-green sha exists', () => {
    const t = runBriefText(run());
    expect(t).toContain('red gate run gate-1 at 1234567 (exit 7, stage unit)');
    expect(t).toContain('- x.test.ts:10\n- y.test.ts:20');
    expect(t).toContain('Log: logs/gate-1.log');
    expect(t).toContain('Suspect range: aaaaaaa..1234567 (`git log --oneline aaaaaaa..1234567`, 4 commits)');
  });
  it('says no last green sha, no stage, no parsed failures and no log when absent', () => {
    const t = runBriefText(run({ suspect: { from: null, to: '1234567890abcdef', count: 0 }, stage: null, failing: [], logPath: null }));
    expect(t).toContain('Suspect range: up to 1234567 (no last green sha)');
    expect(t).toContain('(exit 7)');
    expect(t).not.toContain('stage');
    expect(t).toContain('- (none parsed; read the log)');
    expect(t).toContain('Log: (none recorded)');
  });
});
