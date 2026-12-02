import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { ledgerVerdicts, loadSloTable, missedGateSlots, readMainLog, readMainLogChecked } from '../../tools/ci/gate-miss';
import { greensFrom } from '../../tools/ci/pc-greens';
import type { PcRun } from '../../tools/ci/pc-run';
import { evaluate, type SloFacts } from '../../tools/ci/slo-logic';

const sha = (i: number): string => i.toString(16).padStart(40, '0');
const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
function row(i: number, finished: Date, verdict: PcRun['verdict']): PcRun {
  return { runId: `20261201-0000${String(i).padStart(2, '0')}-unit-abc${String(i)}`, kind: 'gate', sha: sha(i), lastGreenSha: null, suspect: { from: null, to: sha(i), count: 0 }, machine: 'pc', verdict, code: verdict === 'ok' ? 0 : 1, failing: [], logPath: null, stage: null, next: 'none', finishedAt: finished.toISOString() };
}

// Ledger fixture: a verdict at 08:30, then 09:xx..11:xx rows that are submissions without a verdict (not-run, usage); main moved on at 06:00.
const rows = [row(1, at(8, 30), 'ok'), row(2, at(9, 30), 'not-run'), row(3, at(10, 30), 'not-run'), row(4, at(11, 30), 'usage')];
const mainLog = [{ sha: sha(99), ms: at(6, 0).getTime() }];
const now = at(14, 0);

describe('one missed-slot count for pc:greens, slo:check and the pc-gate alarm', () => {
  it('rows without a pass/red verdict count as missed (the submission count said 0 here)', () => {
    expect(missedGateSlots({ nowMs: now.getTime(), localOffsetMin: 0, mainLog, verdicts: ledgerVerdicts(rows) })).toHaveLength(5); // 09..13
  });
  it('pc:greens and slo:check agree on the same ledger fixture', () => {
    const greens = greensFrom(rows, [], now, 24, { mainLog }, false, 0);
    const facts: SloFacts = { nowMs: now.getTime(), localOffsetMin: 0, mainLog, verdicts: ledgerVerdicts(rows) };
    const slo = evaluate(facts, loadSloTable()).find((f) => f.stage === 'gate');
    expect(slo?.missed).toBe(5);
    expect(greens.missedHours).toBe(slo?.missed);
  });
});

describe('a git failure is visible, not a silent zero', () => {
  const dir = join(process.cwd(), '.scratch', 'gate-miss-git-failure-repo');
  it('readMainLog on a repo without main writes a RED stderr line; the checked variant says unknown', () => {
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    execFileSync('git', ['init', '-q'], { cwd: dir });
    const write = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      expect(readMainLog(dir)).toEqual([]);
      expect(write.mock.calls.map((c) => String(c[0])).join('')).toMatch(/^RED gate-miss: git log failed: /m);
    } finally { write.mockRestore(); }
    const r = readMainLogChecked(dir);
    expect(r.ok).toBe(false);
    rmSync(dir, { recursive: true, force: true });
  });
  it('a real repo log is unchanged', () => {
    const r = readMainLogChecked(process.cwd());
    expect(r.ok).toBe(true);
    expect(r.ok && r.log.length).toBeGreaterThan(0);
  });
});
