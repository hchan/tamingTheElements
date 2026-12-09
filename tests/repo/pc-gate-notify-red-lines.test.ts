import { describe, expect, it } from 'vitest';
import { stalledLine, unreadableLine, watchdogLine } from '../../tools/ci/pc-gate-notify';

const now = new Date('2026-01-02T03:04:05.000Z');
const iso = '2026-01-02T03:04:05.000Z';

describe('stalledLine', () => {
  it('shows the 7-char sha, the stalled stage and the reason', () => {
    expect(stalledLine(now, 'abcdef1234', 'why')).toBe(`${iso} pc-gate RED sha=abcdef1 stage=stalled why`);
  });
  it('shows ? when the sha is null', () => {
    expect(stalledLine(now, null, 'why')).toBe(`${iso} pc-gate RED sha=? stage=stalled why`);
  });
});

describe('watchdogLine', () => {
  it('names the watchdog stage and the elapsed milliseconds', () => {
    const line = watchdogLine(now, 120000);
    expect(line.startsWith(`${iso} pc-gate RED`)).toBe(true);
    expect(line).toContain('stage=watchdog');
    expect(line).toContain('after 120000 ms');
  });
});

describe('unreadableLine', () => {
  it('is a single line even when the error holds CR and LF', () => {
    const line = unreadableLine(now, 'f.json', 'bad\r\nline');
    expect(line).not.toMatch(/[\r\n]/);
    expect(line).toBe(`${iso} pc-gate RED unreadable status f.json: bad line`);
  });
});
