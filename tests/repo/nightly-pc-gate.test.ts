import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describePcGate, FREEZE_STALE_MS, pcGateNote, pcGateView, pcLabel, readPcGateFile, supersedingGreen, type PcFileStatus } from '../../tools/ci/nightly-pc-gate';

const T = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const NOW = new Date(2026, 10, 20, 2, 0, 0);
const anc = (a: string, b: string): boolean => a === OLD && b === T;
const st = (o: PcFileStatus): PcFileStatus => ({ failed: [], freeze: { on: false, reason: '' }, ...o });

describe('pcGateView and labels', () => {
  it('green on T: agree-green with a green Mac, mac-only-red with a red Mac', () => {
    expect(pcGateView(st({ sha: T, state: 'pass' }), T, 'green', anc, NOW)).toMatchObject({ view: 'pc-green', label: 'agree-green', shaMatch: 'exact' });
    expect(pcGateView(st({ sha: T, state: 'pass' }), T, 'red', anc, NOW).label).toBe('mac-only-red');
  });
  it('red on T: pc-only-red vs agree-red, failing files capped at 5, firstRedSha and stage reported', () => {
    const n = pcGateView(st({ sha: T, state: 'red', failed: ['1', '2', '3', '4', '5', '6', '7'], firstRedSha: OLD, failure: { stage: 'lint' } }), T, 'green', anc, NOW);
    expect(n).toMatchObject({ view: 'pc-red-same', label: 'pc-only-red', firstRedSha: OLD.slice(0, 7), stage: 'lint' });
    expect(n.failing).toEqual(['1', '2', '3', '4', '5']);
    expect(pcGateView(st({ sha: T, state: 'red' }), T, 'red', anc, NOW).label).toBe('agree-red');
  });
  it('red on an ancestor of the pushed sha is pc-red-ancestor, not a red', () => {
    expect(pcGateView(st({ sha: OLD, state: 'red', failed: ['x'] }), T, 'green', anc, NOW)).toMatchObject({ view: 'pc-red-ancestor', label: 'pc-red-ancestor', shaMatch: 'ancestor' });
  });
  it('red or green on an unrelated sha, and without an ancestor probe, is no verdict', () => {
    expect(pcGateView(st({ sha: OLD, state: 'red' }), T, 'green', undefined, NOW)).toMatchObject({ view: 'no-verdict', label: 'no-pc-verdict', shaMatch: 'none' });
    expect(pcGateView(st({ sha: OLD, state: 'pass' }), T, 'green', anc, NOW)).toMatchObject({ view: 'no-verdict', shaMatch: 'ancestor' });
  });
  it('not-run, unreachable and pending are no verdict and never expose the old failed list', () => {
    for (const state of ['not-run', 'unreachable', 'pending'] as const) {
      const n = pcGateView(st({ sha: T, state, failed: ['old.spec.ts'] }), T, 'green', anc, NOW);
      expect(n).toMatchObject({ view: 'no-verdict', label: 'no-pc-verdict', failing: [] });
    }
  });
  it('an unknown Mac verdict with a PC verdict is no-mac-verdict', () => {
    expect(pcLabel('pc-green', 'unknown')).toBe('no-mac-verdict');
  });
  it('freeze is reported with a stale flag from the status age, and never changes the label', () => {
    const fresh = pcGateView(st({ sha: T, state: 'pass', freeze: { on: true, reason: 'red longer than 90 min' }, updatedAt: new Date(NOW.getTime() - 60 * 60_000).toISOString() }), T, 'green', anc, NOW);
    expect(fresh).toMatchObject({ label: 'agree-green', ageMin: 60, freeze: { on: true, stale: false } });
    const stale = pcGateView(st({ sha: T, state: 'pass', freeze: { on: true, reason: 'r' }, updatedAt: new Date(NOW.getTime() - FREEZE_STALE_MS - 60_000).toISOString() }), T, 'green', anc, NOW);
    expect(stale.freeze.stale).toBe(true);
  });
  it('strings are redacted and the report line is one line', () => {
    const n = pcGateView(st({ sha: T, state: 'red', failed: ['ssh me@10.1.2.3 failed'] }), T, 'green', anc, NOW);
    expect(JSON.stringify(n)).not.toContain('10.1.2.3');
    expect(describePcGate(n)).toHaveLength(1);
    expect(describePcGate(undefined)).toEqual([]);
  });
});

describe('readPcGateFile / pcGateNote', () => {
  let dir: string;
  beforeEach(() => {
    mkdirSync(resolve('.scratch'), { recursive: true });
    dir = mkdtempSync(join(resolve('.scratch'), 'pc-gate-note-'));
  });
  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });
  it('a missing file is undefined and gives no-pc-verdict', () => {
    expect(readPcGateFile(dir)).toBeUndefined();
    expect(pcGateNote(dir, T, 'green').label).toBe('no-pc-verdict');
  });
  it('a corrupt or non-object file never throws', () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), '{nope');
    expect(readPcGateFile(dir)).toBeUndefined();
    writeFileSync(join(dir, 'pc-gate-status.json'), '[1,2]');
    expect(pcGateNote(dir, T, 'green').label).toBe('no-pc-verdict');
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: 5, state: 'red', failed: 'x', freeze: 3 }));
    expect(pcGateNote(dir, T, 'green').view).toBe('no-verdict');
  });
  it('a throwing ancestor probe falls back to no-pc-verdict', () => {
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: OLD, state: 'red' }));
    expect(pcGateNote(dir, T, 'green', () => { throw new Error('boom'); }).label).toBe('no-pc-verdict');
  });
});

describe('supersedingGreen', () => {
  const RED = 'c'.repeat(40);
  const GREEN = 'd'.repeat(40);
  const blocker = `open PC gate red ${RED.slice(0, 7)} since x`;
  const row = (sha: string, verdict: string, kind = 'gate'): { kind: string; verdict: string; sha: string; runId: string } => ({ kind, verdict, sha, runId: sha.slice(0, 3) });
  const desc = (a: string, b: string): boolean => a === RED && b === GREEN;
  it('a non-red blocker gives undefined', () => {
    expect(supersedingGreen('something else', [row(RED, 'red'), row(GREEN, 'ok')], desc)).toBeUndefined();
  });
  it('a green on the red\'s own sha does not count', () => {
    expect(supersedingGreen(blocker, [row(RED, 'red'), row(RED, 'ok')], () => true)).toBeUndefined();
  });
  it('a green not descended from the red gives undefined', () => {
    expect(supersedingGreen(blocker, [row(RED, 'red'), row(GREEN, 'ok')], () => false)).toBeUndefined();
  });
  it('returns the first descendant green sha', () => {
    expect(supersedingGreen(blocker, [row(RED, 'red'), row(GREEN, 'ok')], desc)).toBe(GREEN);
  });
});
