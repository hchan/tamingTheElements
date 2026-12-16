import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { main, runsFrom, tableText } from '../../tools/ci/e2e-runs';
import { gitInit } from './helpers/git-fixture';

const sha = (c: string): string => c.repeat(40);
const row = (o: Record<string, unknown>): string => JSON.stringify({ schema: 1, state: 'pass', sha: sha('a'), rawId: '', startedAt: '2026-11-28T06:00:00.000Z', finishedAt: '2026-11-28T07:00:00.000Z', ranOn: 'pc', failed: [], flaky: [], unrecorded: [], ...o });
const now = new Date('2026-12-01T12:00:00.000Z');

const lines = [
  row({ state: 'pass', sha: sha('a'), startedAt: '2026-11-28T06:00:00.000Z' }),
  'not json {',
  row({ state: 'red', sha: sha('b'), startedAt: '2026-11-29T06:00:00.000Z', finishedAt: '2026-11-29T07:30:00.000Z', failed: [{}, {}], flaky: [{}], unrecorded: [{}], ranOn: '' }),
  row({ state: 'not-run', sha: sha('c'), startedAt: '2026-11-30T06:00:00.000Z', finishedAt: '', reason: 'precheck failed' }),
  row({ state: 'not-run', sha: sha('d'), startedAt: '2026-12-01T06:00:00.000Z', finishedAt: '2026-12-01T06:05:00.000Z', reason: 'newest reason' }),
];

describe('e2e-runs', () => {
  it('shows corrupt lines as unreadable rows and orders newest first', () => {
    const r = runsFrom(lines, now);
    expect(r.runs.map((x) => x.sha)).toEqual(['ddddddd', 'ccccccc', 'bbbbbbb', '', 'aaaaaaa']);
  });
  it('limits with n', () => {
    expect(runsFrom(lines, now, 2).runs).toHaveLength(2);
  });
  it('counts, machine, duration and unknowns', () => {
    const b = runsFrom(lines, now).runs[2];
    expect([b?.failed, b?.flaky, b?.unrecorded, b?.machine, b?.durationSec]).toEqual([2, 1, 1, '?', 5400]);
    expect(runsFrom(lines, now).runs[1]?.durationSec).toBeNull();
    expect(runsFrom(lines, now).runs[0]?.behind).toBeNull();
  });
  it('counts consecutive non-pass nights and reports the newest not-run reason', () => {
    const r = runsFrom(lines, now);
    expect(r.consecutiveNonPass).toBe(4);
    expect(r.newestNotRunReason).toBe('newest reason');
    expect(r.newestAgeH).toBe(6);
    expect(tableText(r)).toContain('newest not-run reason: newest reason');
    expect(tableText(r)).toContain('consecutive non-pass nights: 4');
  });
  it('uses ctx for subject, behind and pc green; later rawId line replaces earlier', () => {
    const l = [row({ state: 'submitted', rawId: 'x', finishedAt: '' }), row({ state: 'pass', rawId: 'x' })];
    const r = runsFrom(l, now, 24, { subject: () => 'subj', behind: () => 4, pcGreens: new Set([sha('a')]) });
    expect(r.runs).toHaveLength(1);
    expect(r.runs[0]).toMatchObject({ state: 'pass', subject: 'subj', behind: 4, pcGreen: true });
    expect(r.consecutiveNonPass).toBe(0);
  });
  it('shows the recorded duration, not collect minus start; marks the fallback', () => {
    const l = [
      row({ startedAt: '2026-11-28T23:00:00.000Z', finishedAt: '2026-11-29T02:00:00.000Z', durationMs: 6_780_000 }),
      row({ sha: sha('b'), startedAt: '2026-11-29T23:00:00.000Z', finishedAt: '2026-11-30T02:00:00.000Z' }),
    ];
    const r = runsFrom(l, now);
    expect(r.runs[1]).toMatchObject({ durationSec: 6780, durationRecorded: true });
    expect(r.runs[0]).toMatchObject({ durationSec: 10800, durationRecorded: false });
    const rows = tableText(r).split('\n');
    expect(rows[2]).toMatch(/ 1:53 /);
    // anchor on column spaces: a local start time such as "23:00" (UTC runners) must not match a "3:00" duration
    expect(rows[2]).not.toMatch(/\s~?3:00\s/);
    expect(rows[1]).toMatch(/ ~3:00 /);
  });
  it('prints the ~ legend only when a shown row uses the fallback duration', () => {
    const rec = row({ durationMs: 6_780_000 });
    const fb = row({ sha: sha('b'), startedAt: '2026-11-29T23:00:00.000Z', finishedAt: '2026-11-30T02:00:00.000Z' });
    expect(tableText(runsFrom([rec, fb], now))).toContain('~ = estimated from collect time (no recorded duration)');
    expect(tableText(runsFrom([rec], now))).not.toContain('estimated from collect time');
  });
});

describe('e2e-runs corrupt history lines', () => {
  const bad = [row({}), '{torn', '[]', ''];
  it('counts unreadable lines (torn JSON, non-object) in the report and the footer', () => {
    const r = runsFrom(bad, now);
    expect(r.corrupt).toBe(2);
    expect(r.runs).toHaveLength(3);
    expect(tableText(r)).toContain('2 unreadable history line(s)');
  });
  it('leaves output unchanged when no line is corrupt', () => {
    const r = runsFrom([row({})], now);
    expect(r.corrupt).toBe(0);
    expect(tableText(r)).not.toContain('unreadable');
  });
});

describe('e2e-runs torn history is visible as rows', () => {
  const a = row({ state: 'pass', startedAt: '2026-11-28T06:00:00.000Z' });
  const c = row({ state: 'pass', sha: sha('c'), startedAt: '2026-11-30T06:00:00.000Z' });
  it('a torn line between two runs is an unreadable row and counts as non-pass', () => {
    const r = runsFrom([a, '{torn', c], now);
    expect(r.runs.map((x) => x.state)).toEqual(['pass', 'unreadable', 'pass']);
    expect(r.runs[1]?.reason).toContain('line 2');
    const r2 = runsFrom([a, c, '{torn'], now);
    expect(r2.runs[0]?.state).toBe('unreadable');
    expect(r2.consecutiveNonPass).toBe(1);
  });
  it('a row without a usable startedAt is an unreadable row and is counted corrupt', () => {
    const r = runsFrom([a, row({ state: 'red', startedAt: 'garbage' })], now);
    expect(r.corrupt).toBe(1);
    expect(r.runs.map((x) => x.state)).toEqual(['unreadable', 'pass']);
    expect(r.consecutiveNonPass).toBe(1);
    expect(tableText(r)).toContain('unreadable');
  });
  it('main stays silent for a missing history file and names the file on stderr for a torn line', () => {
    const dir = join(process.cwd(), '.scratch', 'e2e-runs-torn-history-visible', 'fx');
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    gitInit(dir);
    mkdirSync(join(dir, '.git', 'tte-gate'), { recursive: true });
    const hist = join(dir, '.git', 'tte-gate', 'nightly-history.jsonl');
    const errs: string[] = [];
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation((s) => { errs.push(String(s)); return true; });
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      expect(main([], dir)).toBe(0);
      expect(errs.join('')).toBe('');
      writeFileSync(hist, `${a}\n{torn\n`);
      // the fixture repo has no commit `a`, so the git lookup fails and main exits 1 (2817566ce)
      expect(main([], dir)).toBe(1);
      expect(errs.join('')).toMatch(/nightly-history\.jsonl.*line 2/);
    } finally { spy.mockRestore(); out.mockRestore(); }
  });

  it('--help exits 0 and an unknown flag exits 2, both before any git call', () => {
    const git = vi.fn(() => null);
    const io = { git, readFile: () => '' };
    const errs: string[] = [];
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation((s) => { errs.push(String(s)); return true; });
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    try {
      expect(main(['--help'], '.', io)).toBe(0);
      expect(main(['-h'], '.', io)).toBe(0);
      expect(main(['--bogus'], '.', io)).toBe(2);
      expect(git).not.toHaveBeenCalled();
      expect(errs.join('')).toMatch(/usage: e2e-runs\.ts/);
    } finally { spy.mockRestore(); out.mockRestore(); }
  });
});
