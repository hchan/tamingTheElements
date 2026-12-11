import { describe, expect, it } from 'vitest';
import { GATE_DUE_MS, SILENT_MS, overdueLines } from '../../tools/ci/pc-channel-overdue';

const nowMs = new Date(2026, 10, 30, 12, 0).getTime();
const gateLines = (mainMovedMs: number): string[] =>
  overdueLines({ nowMs, localMinutes: 12 * 60, mainMovedMs, runs: [] }).filter((l) => l.includes('gate'));

describe('pc-channel-overdue constants', () => {
  it('pins the due and silent windows', () => {
    expect(GATE_DUE_MS).toBe(75 * 60_000);
    expect(SILENT_MS).toBe(26 * 3_600_000);
  });
  it('names the silent window in the empty-ledger line', () => {
    expect(overdueLines({ nowMs, localMinutes: 12 * 60, runs: [] })[0]).toContain('no PcRun record in 26 h (ledger empty)');
  });
  it('raises the gate line only strictly past GATE_DUE_MS', () => {
    expect(gateLines(nowMs - GATE_DUE_MS)).toEqual([]);
    expect(gateLines(nowMs - GATE_DUE_MS - 1)).toHaveLength(1);
  });
});
