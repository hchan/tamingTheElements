import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { LEDGER_FILE, readLedger, recordMacRun } from '../../tools/ci/pc-run-ledger';
import { greensFrom, main, missedSlots, newestGreen, localStamp, osOffsetMin, submittedAtFromRunId, tableText } from '../../tools/ci/pc-greens';
import type { PcRun } from '../../tools/ci/pc-run';
import { gitInit } from './helpers/git-fixture';

const sha = (i: number): string => i.toString(16).padStart(40, '0');
const NOW = new Date(2026, 11, 2, 9, 0, 0);

function row(i: number, finished: Date, verdict: PcRun['verdict'] = 'ok', kind: PcRun['kind'] = 'gate'): PcRun {
  return { runId: `20261201-0000${String(i).padStart(2, '0')}-unit-abc${String(i)}`, kind, sha: sha(i), lastGreenSha: null, suspect: { from: null, to: sha(i), count: 0 }, machine: 'pc', verdict, code: verdict === 'ok' ? 0 : 1, failing: [], logPath: null, stage: null, next: 'none', finishedAt: finished.toISOString() };
}

describe('pc:greens', () => {
  it('keeps exactly the newest 24 of 30 mixed rows and flags nightly shas', () => {
    const rows: PcRun[] = [];
    for (let i = 0; i < 30; i++) {
      const v: PcRun['verdict'] = i % 5 === 4 ? 'red' : 'ok';
      rows.push(row(i, new Date(2026, 11, 1, 8, i * 10), v, i === 9 ? 'e2e-nightly' : 'gate'));
    }
    const rep = greensFrom(rows, [sha(28)], NOW);
    expect(rep.greens).toHaveLength(24);
    const times = rep.greens.map((g) => Date.parse(g.finishedAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(rep.greens.every((g) => g.machine === 'PC')).toBe(true);
    expect(rep.greens.filter((g) => g.nightly).map((g) => g.sha)).toEqual([sha(28).slice(0, 7)]);
    expect(rep.greens.some((g) => g.runId.endsWith('abc9'))).toBe(false);
    expect(rep.newestAgeH).toBeGreaterThan(0);
    expect(newestGreen(NOW, rows)?.sha).toBe(sha(28));
  });

  const mainLog = [{ sha: sha(99), ms: new Date(2026, 11, 1, 6, 0).getTime() }];
  it('lists a 10:00-14:00 gap as 4 missed daytime gate slots', () => {
    const rows = [row(1, new Date(2026, 11, 1, 8, 30)), row(2, new Date(2026, 11, 1, 9, 30))];
    const rep = greensFrom(rows, [], new Date(2026, 11, 1, 14, 0), 24, { mainLog }, false, 0); // offset 0 injected: machine-independent
    expect(rep.missedHours).toBe(4);
    expect(rep.missedSlots.map((s) => new Date(s).getHours())).toEqual([13, 12, 11, 10]);
  });

  it('counts OS-local slots consistently under two offsets; a not-run row serves nothing', () => {
    const now = new Date(2026, 11, 1, 16, 0);
    const rows = [row(1, new Date(2026, 11, 1, 8, 30)), row(3, new Date(2026, 11, 1, 11, 5)), row(4, new Date(2026, 11, 1, 13, 5), 'not-run')];
    const osHours = (off: number): number[] => missedSlots(rows, now, off, mainLog).map((s) => (new Date(s).getHours() + off / 60 + 24) % 24);
    expect(osHours(0)).toEqual([15, 14, 13, 12]);
    // OS clock 1 h ahead: now is 17:00 OS, the 11:05 verdict sits at 12:05 OS
    expect(osHours(60)).toEqual([16, 15, 14, 13]);
    expect(osOffsetMin(now, 17 * 60)).toBe(60);
    expect(osOffsetMin(new Date(2026, 11, 1, 0, 30), 23 * 60 + 30)).toBe(-60);
  });

  it('converts the runId UTC stamp to submittedAt and uses it when no summary exists', () => {
    expect(submittedAtFromRunId('20261201-045344-unit-3c70b2')).toBe('2026-12-01T04:53:44.000Z');
    expect(submittedAtFromRunId('nonsense')).toBeNull();
    const r: PcRun = { ...row(1, new Date('2026-12-01T05:08:26.000Z')), runId: '20261201-045344-unit-3c70b2' };
    const g = greensFrom([r], [], NOW).greens[0];
    expect(g?.startedAt).toBe('2026-12-01T04:53:44.000Z');
    expect(g?.startedApprox).toBe(true);
    expect(g?.durationSec).toBe(882);
    const s = greensFrom([r], [], NOW, 24, { summarySec: () => 600 }).greens[0];
    expect(s?.startedApprox).toBe(false);
    expect(s?.durationSec).toBe(600);
    expect(s?.startedAt).toBe('2026-12-01T04:58:26.000Z');
  });

  it('prints the machine column', () => {
    const txt = tableText(greensFrom([row(1, new Date(2026, 11, 1, 9, 0))], [], NOW, 24, { subject: () => 'Merge x', behind: () => 3 }));
    expect(txt).toContain('machine');
    expect(txt).toMatch(/\bPC\b/);
    expect(txt).toContain('Merge x');
  });
});

describe('pc:greens completed column zone', () => {
  it('prints OS-local completion time (Node + offset) consistent with newestAgeH', () => {
    const fin = new Date('2026-12-01T10:47:00.000Z'); // 16:47 on a clock whose offset is 0 from Node
    const now = new Date(fin.getTime() + 6 * 60_000); // 0.1 h later
    const rep = greensFrom([row(1, fin)], [], now);
    expect(rep.newestAgeH).toBe(0.1);
    const g = rep.greens[0];
    const nodeLocal = localStamp(g?.finishedAt ?? '');
    // OS clock 1 h ahead of Node (the 2026-12-01 Vancouver case): column must read 1 h later than Node's
    const osLocal = localStamp(g?.finishedAt ?? '', 60);
    expect(Date.parse(osLocal.replace(' ', 'T') + ':00') - Date.parse(nodeLocal.replace(' ', 'T') + ':00')).toBe(3_600_000);
    expect(tableText(rep, false, 60)).toContain(osLocal);
    expect(tableText(rep, false, 60)).not.toContain(`${nodeLocal}  `);
    expect(tableText(rep, false, 60)).toContain('newest green age: 0.1 h');
  });
});

describe('pc:greens failed runs', () => {
  it('lists red and not-run rows newest first with stage and failed count; newestGreen stays pass only', () => {
    const red = { ...row(2, new Date(2026, 11, 1, 9, 30), 'red'), stage: 'unit', failing: ['a.test.ts:1', 'b.test.ts:2'] };
    const rows = [row(1, new Date(2026, 11, 1, 8, 30)), red, row(3, new Date(2026, 11, 1, 9, 45), 'not-run')];
    const rep = greensFrom(rows, [], NOW);
    expect(rep.runs.map((r) => r.verdict)).toEqual(['not-run', 'red', 'ok']);
    expect(rep.runs[1]).toMatchObject({ stage: 'unit', failed: 2 });
    expect(rep.greens).toHaveLength(1);
    expect(newestGreen(NOW, rows)?.sha).toBe(sha(1));
    const txt = tableText(rep);
    expect(txt).toContain('verdict');
    expect(txt).toContain('unit 2 failed');
    expect(txt).toMatch(/red/);
    expect(tableText(rep, true)).not.toMatch(/not-run/);
  });
});

describe('pc:greens Mac rows', () => {
  const mac = (i: number, kind: PcRun['kind'], verdict: PcRun['verdict']): PcRun => ({ ...row(i, new Date(2026, 11, 1, 12, 0), verdict, kind), machine: 'mac' });

  it('omits Mac rows by default, lists them as Mac with all, and newestGreen stays PC only', () => {
    const rows = [row(1, new Date(2026, 11, 1, 10, 0)), mac(2, 'gate', 'ok'), mac(3, 'gate-fast', 'not-run')];
    expect(greensFrom(rows, [], NOW).greens.map((g) => g.machine)).toEqual(['PC']);
    expect(greensFrom(rows, [], NOW, 24, {}, true).greens.map((g) => g.machine)).toEqual(['Mac', 'PC']);
    expect(newestGreen(NOW, rows)?.sha).toBe(sha(1));
  });

  it('recordMacRun appends a mac gate row and a never-green fallback row', () => {
    const dir = join(process.cwd(), '.scratch', 'gate-ledger-mac-rows', `t${String(process.pid)}`);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    gitInit(dir);
    const g = recordMacRun(dir, { kind: 'gate', verdict: 'ok', code: 0, sha: sha(7), now: new Date(2026, 11, 1, 9, 0) });
    const f = recordMacRun(dir, { kind: 'gate-fast', verdict: 'not-run', code: 0, sha: sha(8), now: new Date(2026, 11, 1, 9, 5), stage: 'cpu-fallback' });
    expect(g?.machine).toBe('mac');
    expect(f?.verdict).not.toBe('ok');
    const rows = readLedger(join(dir, '.git', 'tte-gate', LEDGER_FILE));
    expect(rows.map((r) => [r.machine, r.kind, r.verdict])).toEqual([['mac', 'gate', 'ok'], ['mac', 'gate-fast', 'not-run']]);
    expect(greensFrom(rows, [], NOW).greens).toHaveLength(0);
    expect(greensFrom(rows, [], NOW, 24, {}, true).greens).toHaveLength(1);
    rmSync(dir, { recursive: true, force: true });
  });
});

describe('pc-greens argument handling', () => {
  it('--help prints usage and returns 0; an unknown flag returns 2, before any git or ledger read', () => {
    const dir = join(process.cwd(), '.scratch', 'pc-greens-help', `t${String(process.pid)}`);
    mkdirSync(dir, { recursive: true });
    const out = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const err = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(main(['--help'], dir)).toBe(0);
      expect(out.mock.calls.map((c) => String(c[0])).join('')).toContain('usage: pc-greens.ts');
      expect(main(['-h'], dir)).toBe(0);
      expect(main(['--bogus'], dir)).toBe(2);
      expect(err.mock.calls.map((c) => String(c[0])).join('')).toContain('usage: pc-greens.ts');
      expect(main(['--n', '5', '--bogus'], dir)).toBe(2);
    } finally { out.mockRestore(); err.mockRestore(); rmSync(dir, { recursive: true, force: true }); }
  });
});
