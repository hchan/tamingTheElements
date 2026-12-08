import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { pcOverdueText } from '../../tools/ci/coord-state';
import { overdueLines } from '../../tools/ci/pc-channel-overdue';
import type { PcRun } from '../../tools/ci/pc-run';
import { ledgerPath, upsert } from '../../tools/ci/pc-run-ledger';

const at = (h: number, m = 0): number => new Date(2026, 10, 30, h, m).getTime();
const run = (kind: PcRun['kind'], finished: number): PcRun => ({
  runId: `${kind}-${String(finished)}`, kind, sha: 'abcdef123', lastGreenSha: null, suspect: { from: null, to: 'abcdef123', count: 0 }, machine: 'pc',
  verdict: 'ok', code: 0, failing: [], logPath: null, stage: null, next: 'none', finishedAt: new Date(finished).toISOString(),
});
const nightly = run('e2e-nightly', at(0, 30));

describe('pc channel overdue', () => {
  it('main moved 80 min ago with no gate record is OVERDUE', () => {
    const now = at(14);
    const out = overdueLines({ nowMs: now, mainMovedMs: now - 80 * 60_000, runs: [nightly, run('gate', now - 3 * 3_600_000)] });
    expect(out.join('\n')).toMatch(/pc-run OVERDUE: gate/);
  });
  it('main moved 30 min ago is not overdue', () => {
    const now = at(14);
    expect(overdueLines({ nowMs: now, mainMovedMs: now - 30 * 60_000, runs: [nightly, run('gate', now - 3_600_000)] })).toEqual([]);
  });
  it('a gate record after main moved clears the gate rule', () => {
    const now = at(14);
    expect(overdueLines({ nowMs: now, mainMovedMs: now - 80 * 60_000, runs: [nightly, run('gate', now - 10 * 60_000)] })).toEqual([]);
  });
  it('no nightly e2e record at 06:31 is OVERDUE', () => {
    const out = overdueLines({ nowMs: at(6, 31), runs: [run('gate', at(5))] });
    expect(out.join('\n')).toMatch(/nightly e2e/);
    expect(overdueLines({ nowMs: at(6, 29), runs: [run('gate', at(5))] })).toEqual([]);
  });
  it('injected OS local minutes win over the Date hours', () => {
    const runs = [run('gate', at(5))];
    expect(overdueLines({ nowMs: at(6, 29), runs })).toEqual([]);
    expect(overdueLines({ nowMs: at(6, 29), localMinutes: 6 * 60 + 31, runs }).join('\n')).toMatch(/nightly e2e/);
    expect(overdueLines({ nowMs: at(6, 31), localMinutes: 6 * 60 + 29, runs })).toEqual([]);
  });
  it('a 26 h silent or empty ledger is OVERDUE', () => {
    const now = at(12);
    expect(overdueLines({ nowMs: now, runs: [run('gate', now - 27 * 3_600_000)] }).join('\n')).toMatch(/no PcRun record in 26 h/);
    expect(overdueLines({ nowMs: now, runs: [] }).join('\n')).toMatch(/ledger empty/);
  });
});

describe('overdue keyed on the oldest untested commit', () => {
  it('merges every 20 min with a 2 h old verdict is OVERDUE even though main HEAD is fresh', () => {
    const now = at(14);
    const commitsMs = [1, 2, 3, 4, 5, 6].map((k) => now - k * 20 * 60_000);
    const runs = [nightly, run('gate', now - 2 * 3_600_000 - 5 * 60_000)];
    expect(overdueLines({ nowMs: now, mainMovedMs: commitsMs[0], runs }).join('\n')).toBe('');
    expect(overdueLines({ nowMs: now, mainMovedMs: commitsMs[0], mainCommitsMs: commitsMs, runs }).join('\n')).toMatch(/pc-run OVERDUE: gate/);
  });
});

describe('coord:show pc channel section', () => {
  let common = '';
  beforeEach(() => {
    mkdirSync(join(process.cwd(), '.scratch'), { recursive: true });
    common = mkdtempSync(join(process.cwd(), '.scratch', 'overdue-'));
  });
  afterEach(() => { rmSync(common, { recursive: true, force: true }); });
  it('prints OVERDUE for an empty ledger and on time after fresh records', () => {
    const now = at(12);
    expect(pcOverdueText(common, now)).toMatch(/pc-run OVERDUE/);
    upsert(ledgerPath(common), run('e2e-nightly', at(0, 30)));
    upsert(ledgerPath(common), run('gate', at(11, 30)));
    expect(pcOverdueText(common, now)).toBe('(main time unknown: gate overdue rule skipped)'); // .scratch dir is no git repo
  });
});
