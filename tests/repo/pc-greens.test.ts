import { describe, expect, it } from 'vitest';
import { greensFrom, newestGreen, submittedAtFromRunId, tableText } from '../../tools/ci/pc-greens';
import type { PcRun } from '../../tools/ci/pc-run';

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

  it('lists a 10:00-14:00 gap as 4 missed daytime hours', () => {
    const rows = [row(1, new Date(2026, 11, 1, 8, 30)), row(2, new Date(2026, 11, 1, 9, 30)), row(3, new Date(2026, 11, 1, 14, 5)), row(4, new Date(2026, 11, 1, 15, 5))];
    const rep = greensFrom(rows, [], new Date(2026, 11, 1, 16, 0));
    expect(rep.missedHours).toBe(4);
    expect(rep.missedSlots.map((s) => new Date(s).getHours())).toEqual([10, 11, 12, 13]);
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
