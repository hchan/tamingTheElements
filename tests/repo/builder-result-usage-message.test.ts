import { GATE_LABELS, usageMessage } from '../../tools/ci/builder-result';
import { describe, expect, it } from 'vitest';

const GATE = '--gate (a label, or --reason for skipped)';
const EXIT = '--exit <n> (integer gate exit code)';
const EXAMPLE = 'example: builder:result --gate gate:fast --exit 3';

describe('builder-result usageMessage', () => {
  it('names only --gate when only the gate is bad', () => {
    const first = usageMessage(true, false).split('\n')[0];
    expect(first).toBe(`error: missing or invalid ${GATE}`);
  });
  it('names only --exit when only the exit is bad', () => {
    const first = usageMessage(false, true).split('\n')[0];
    expect(first).toBe(`error: missing or invalid ${EXIT}`);
  });
  it('joins both with " and " in gate-then-exit order', () => {
    expect(usageMessage(true, true).split('\n')[0]).toBe(`error: missing or invalid ${GATE} and ${EXIT}`);
  });
  it('with nothing bad the flag list is empty (no stray separator)', () => {
    expect(usageMessage(false, false).split('\n')[0]).toBe('error: missing or invalid ');
  });
  it('always has three lines: error, example, usage', () => {
    for (const [g, e] of [[true, false], [false, true], [true, true]] as const) {
      const lines = usageMessage(g, e).split('\n');
      expect(lines).toHaveLength(3);
      expect(lines[1]).toBe(EXAMPLE);
      expect((lines[2] ?? '').startsWith('usage: tsx tools/ci/builder-result.ts --gate <')).toBe(true);
    }
  });
  it('the usage line lists every gate label, pipe-separated, and the optional flags', () => {
    const usage = usageMessage(true, true).split('\n')[2] ?? '';
    expect(usage).toContain(`<${GATE_LABELS.join('|')}>`);
    expect(usage).toContain('[--gate-log <path>, required unless skipped]');
    expect(usage).toContain('[--reason <why>, required for skipped]');
    expect(usage.endsWith('--exit <n> [--e2e <line>] [--followups a,b] --failing-first <test id> yes|no|n/a "<reason>"')).toBe(true);
  });
});
