import { describe, expect, it } from 'vitest';
import { restAlarmLine } from '../../tools/ci/nightly-rest';
import { notRunStatus, pendingStatus, type NightlyStatus } from '../../tools/ci/nightly-status';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('a');
const AT = new Date('2026-12-06T14:00:00Z');
const ISO = '2026-12-06T14:00:00.000Z';
const base = notRunStatus(SHA, ISO, ISO, 0, 'x');
const red = (titles: string[]): NightlyStatus => ({ ...base, state: 'red', unrecorded: titles.map((title) => ({ file: 'a.spec.ts', title })) });

describe('restAlarmLine', () => {
  it('not-run gives a one-line RED line with the reason', () => {
    const line = restAlarmLine(AT, notRunStatus(SHA, ISO, ISO, 1, 'job\n  lost   at\tPC'));
    expect(line).toBe(`${ISO} nightly RED stage=rest not-run: job lost at PC`);
    expect(line).not.toContain('\n');
  });

  it('truncates a long reason to 200 characters', () => {
    const line = restAlarmLine(AT, notRunStatus(SHA, ISO, ISO, 1, 'r'.repeat(500))) ?? '';
    expect(line.endsWith(`not-run: ${'r'.repeat(200)}`)).toBe(true);
  });

  it('red with 2 unrecorded lists both titles', () => {
    expect(restAlarmLine(AT, red(['a', 'b']))).toBe(`${ISO} nightly RED stage=rest 2 unrecorded red(s): a; b`);
  });

  it('red with no unrecorded gives undefined', () => {
    expect(restAlarmLine(AT, red([]))).toBeUndefined();
  });

  it('pass and pending give undefined', () => {
    expect(restAlarmLine(AT, { ...base, state: 'pass' })).toBeUndefined();
    expect(restAlarmLine(AT, pendingStatus(SHA, 'id', ISO))).toBeUndefined();
    expect(restAlarmLine(AT, { ...red(['a']), state: 'pending' })).toBeUndefined();
  });

  it('the ISO prefix comes from the at argument', () => {
    expect(restAlarmLine(new Date('2027-01-02T03:04:05Z'), red(['t']))?.startsWith('2027-01-02T03:04:05.000Z ')).toBe(true);
  });
});
