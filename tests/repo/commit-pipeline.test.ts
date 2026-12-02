import { describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { greenLine, pipelineFrom, pushLine, pushLineFromFile, tableText } from '../../tools/ci/commit-pipeline';
import type { PcRun } from '../../tools/ci/pc-run';

const A = 'a'.repeat(40);
const B = 'b'.repeat(40);
const C = 'c'.repeat(40);
const run = (sha: string, verdict: PcRun['verdict'], finishedAt: string, machine: PcRun['machine'] = 'pc', kind: PcRun['kind'] = 'gate'): PcRun => ({
  runId: `${sha}-${finishedAt}`, kind, sha, lastGreenSha: null, suspect: { from: null, to: sha, count: 0 }, machine, verdict, code: 0, failing: [], logPath: null, stage: null, next: 'none', finishedAt,
});
const hist = (sha: string, state: string, startedAt: string, failed = 0): string => JSON.stringify({ state, sha, rawId: `r-${startedAt}`, startedAt, finishedAt: startedAt, ranOn: 'pc', failed: Array.from({ length: failed }, (_, i) => ({ title: String(i) })), flaky: [], unrecorded: [], reason: '' });
const NOW = new Date('2026-12-01T12:00:00Z');

describe('pipelineFrom', () => {
  const ledger = [run(A, 'ok', '2026-12-01T01:00:00Z'), run(B, 'red', '2026-12-01T03:00:00Z', 'mac')];
  const lines = [hist(A, 'pass', '2026-12-01T02:00:00Z'), hist(C, 'red', '2026-11-30T02:00:00Z', 2)];
  const pushes = [pushLine(JSON.stringify({ sha: C, pushed: false, blockers: ['gate red'], finishedAt: '2026-12-01T09:00:00Z' }), 'push')].filter((p) => p !== undefined);
  const rep = pipelineFrom(ledger, lines, pushes, NOW, 24, { isPushed: (s) => s === A, behind: () => 3, originMain: A, originMainAt: '2026-12-01T06:00:00Z' });

  it('unions ledger and nightly shas, newest first', () => {
    expect(rep.rows.map((r) => r.sha)).toEqual(['bbbbbbb', 'aaaaaaa', 'ccccccc']);
  });
  it('joins gate, nightly, pushed and the blocker for the named sha', () => {
    const [b, a, c] = rep.rows;
    expect(b).toMatchObject({ gate: 'red (mac)', e2e: '-', pushed: false, blocker: '' });
    expect(a).toMatchObject({ gate: 'pass', e2e: 'pass', pushed: true, behind: 3 });
    expect(c).toMatchObject({ gate: '-', e2e: 'red', failed: 2, pushed: false, blocker: 'gate red [push]' });
  });
  it('footer carries origin/main age and the newest push line; --n caps rows', () => {
    expect(rep.originMain).toBe('aaaaaaa');
    expect(rep.originMainAgeH).toBe(6);
    expect(rep.newestPush).toBe('push 2026-12-01T09:00:00Z: gate red');
    expect(pipelineFrom(ledger, lines, pushes, NOW, 1).rows).toHaveLength(1);
    expect(tableText(rep)).toContain('newest push status: push');
  });
  it('newest PC green footer: sha, age, behind, fresh or stale', () => {
    expect(rep.newestGreen).toEqual({ sha: 'aaaaaaa', ageH: 11, behind: 3, staleForNightly: true });
    expect(tableText(rep).split('\n').pop()).toBe('newest PC green: aaaaaaa 11h old, 3 behind main (nightly target: STALE >6h)');
    const fresh = pipelineFrom([run(B, 'ok', '2026-12-01T09:00:00Z')], [], [], NOW, 24, { behind: () => 0 });
    expect(fresh.newestGreen).toEqual({ sha: 'bbbbbbb', ageH: 3, behind: 0, staleForNightly: false });
    expect(tableText(fresh)).toContain('(nightly target: fresh)');
    expect(pipelineFrom([], [], [], NOW).newestGreen).toBeNull();
  });
  it('a later gate run for the same sha replaces the earlier one', () => {
    const r = pipelineFrom([run(A, 'red', '2026-12-01T01:00:00Z'), run(A, 'ok', '2026-12-01T02:00:00Z')], [], [], NOW);
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]?.gate).toBe('pass');
  });
  it('a corrupt status file shows as an UNREADABLE footer line and json field', () => {
    const rep = pipelineFrom([], [], [pushLine('{bad', 'fix')].filter((p) => p !== undefined), new Date('2026-12-01T12:00:00Z'));
    expect(rep.unreadable).toEqual(['fix']);
    expect(rep.newestPush).toBe('none');
    expect(tableText(rep)).toContain('UNREADABLE nightly-fix-status.json');
  });

  it('pushLine tolerates junk and flags a pushed status', () => {
    expect(pushLine('', 'fix')).toBeUndefined();
    const bad = pushLine('{bad', 'push');
    expect(bad?.pushed).toBe(false);
    expect(bad?.line).toContain('UNREADABLE');
    expect(pushLine(JSON.stringify({ pushed: true, sha: A }), 'push')?.line).toBe('pushed');
  });
});

describe('pushLineFromFile', () => {
  const dir = join(process.cwd(), '.scratch', 'commit-pipeline-read-eacces-gap', 'fixtures');
  mkdirSync(dir, { recursive: true });

  it('treats only ENOENT as missing', () => {
    expect(pushLineFromFile(join(dir, 'absent.json'), 'push')).toBeUndefined();
  });

  it('reports a non-ENOENT read error (EISDIR) as unreadable, not missing', () => {
    const asDir = join(dir, 'is-a-dir.json');
    mkdirSync(asDir, { recursive: true });
    const p = pushLineFromFile(asDir, 'fix');
    expect(p?.unreadable).toBe(true);
    expect(p?.line).toContain('EISDIR');
    expect(p?.line).toContain(asDir);
  });

  it('still parses a readable file', () => {
    const f = join(dir, 'ok.json');
    writeFileSync(f, JSON.stringify({ pushed: true, sha: A }));
    expect(pushLineFromFile(f, 'push')?.line).toBe('pushed');
  });
});

describe('greenLine', () => {
  const footer = (ledger: PcRun[], behind: () => number | null = () => 0): string => greenLine(pipelineFrom(ledger, [], [], NOW, 24, { behind }).newestGreen);
  const NONE = 'newest PC green: none (nightly target: STALE >6h)';
  it('no green prints none and STALE, never fresh', () => {
    expect(greenLine(null)).toBe(NONE);
    expect(greenLine(null)).not.toContain('fresh');
  });
  it.each([
    ['red', run(A, 'red', '2026-12-01T11:00:00Z')],
    ['not-run', run(A, 'not-run', '2026-12-01T11:00:00Z')],
    ['cancelled stage', { ...run(A, 'not-run', '2026-12-01T11:00:00Z'), stage: 'cancelled' }],
    ['mac ok', run(A, 'ok', '2026-12-01T11:00:00Z', 'mac')],
    ['non-gate kind ok', run(A, 'ok', '2026-12-01T11:00:00Z', 'pc', 'e2e-nightly')],
    ['future-dated ok', run(A, 'ok', '2026-12-01T13:00:00Z')],
    ['gate-fast ok (cheap gate only)', run(A, 'ok', '2026-12-01T11:00:00Z', 'pc', 'gate-fast')],
    ['unparseable time ok', run(A, 'ok', 'garbage')],
  ])('%s run is not a green', (_n, r) => {
    expect(footer([r])).toBe(NONE);
  });
  it('a newer red does not replace the older green, which is named with its age', () => {
    const l = footer([run(A, 'ok', '2026-12-01T08:00:00Z'), run(B, 'red', '2026-12-01T11:00:00Z')], () => 2);
    expect(l).toBe('newest PC green: aaaaaaa 4h old, 2 behind main (nightly target: fresh)');
    expect(l).not.toContain('bbbbbbb');
  });
  it('a stale green is labelled STALE, at the 6 h boundary and beyond', () => {
    expect(footer([run(A, 'ok', '2026-12-01T06:00:00Z')])).toContain('6h old, 0 behind main (nightly target: STALE >6h)');
    expect(footer([run(A, 'ok', '2026-11-30T12:00:00Z')])).toContain('24h old, 0 behind main (nightly target: STALE >6h)');
    expect(footer([run(A, 'ok', '2026-12-01T06:06:00Z')])).toContain('fresh');
  });
  it('unknown distance behind main prints ?', () => {
    expect(footer([run(A, 'ok', '2026-12-01T10:00:00Z')], () => null)).toBe('newest PC green: aaaaaaa 2h old, ? behind main (nightly target: fresh)');
  });
});

describe('gate:fast rows are not a PC green', () => {
  it('shows fast-pass as its own verdict and keeps the older full green as newest', () => {
    const rep = pipelineFrom([run(A, 'ok', '2026-12-01T08:00:00Z'), run(B, 'ok', '2026-12-01T11:00:00Z', 'pc', 'gate-fast')], [], [], NOW, 24, { behind: () => 0 });
    expect(rep.rows.find((r) => r.sha === 'bbbbbbb')?.gate).toBe('fast-pass');
    expect(rep.rows.find((r) => r.sha === 'aaaaaaa')?.gate).toBe('pass');
    expect(rep.newestGreen?.sha).toBe('aaaaaaa');
  });
});
