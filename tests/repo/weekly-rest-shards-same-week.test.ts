import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_EXTRA_COLLECT_JOBS, WEEKLY_REST_EXTRA_JOBS, WEEKLY_REST_JOB, plannedJobs } from '../../tools/ci/nightly-install';
import { evaluate, type SloFacts, type SloTable } from '../../tools/ci/slo-logic';

describe('weekly rest shards run inside one week', () => {
  it('three submit and three collect jobs exist on weekdays 0, 1 and 2, all installed with unique labels', () => {
    const jobs = plannedJobs([]);
    const submits = [WEEKLY_REST_JOB, ...WEEKLY_REST_EXTRA_JOBS];
    const collects = [WEEKLY_REST_COLLECT_JOB, ...WEEKLY_REST_EXTRA_COLLECT_JOBS];
    expect(submits.map((j) => j.weekday)).toEqual([0, 1, 2]);
    expect(collects.map((j) => j.weekday)).toEqual([0, 1, 2]);
    for (const j of [...submits, ...collects]) expect(jobs).toContain(j);
    expect(submits.every((j) => j.hour === 10 && j.subcommand === 'submit')).toBe(true);
    expect(collects.every((j) => j.hour === 14 && j.subcommand === 'collect')).toBe(true);
    const labels = jobs.map((j) => j.label);
    expect(new Set(labels).size).toBe(labels.length);
  });

  const table = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as SloTable;
  const ms = (y: number, mo: number, d: number, h: number): number => new Date(y, mo - 1, d, h).getTime(); // 2026-12-06 is a Sunday
  const rest = (now: number, r?: SloFacts['rest']) => evaluate({ nowMs: now, localOffsetMin: 0, mainLog: [], verdicts: [], rest: r }, table).find((f) => f.stage === 'rest');
  it('Monday and Tuesday results count for the Sunday slot (three results a week), and only a lost week is a miss', () => {
    expect(rest(ms(2026, 12, 7, 17), { state: 'pass', startedMs: ms(2026, 12, 7, 10) })).toMatchObject({ missed: 0 });
    expect(rest(ms(2026, 12, 8, 17), { state: 'red', startedMs: ms(2026, 12, 8, 10) })).toMatchObject({ missed: 0 });
    expect(rest(ms(2026, 12, 13, 17), { state: 'pass', startedMs: ms(2026, 12, 8, 10) })).toMatchObject({ missed: 1 }); // next Sunday slot unserved
    expect(table.params).toMatchObject({ restDay: WEEKLY_REST_JOB.weekday, restHour: WEEKLY_REST_JOB.hour });
  });
});
