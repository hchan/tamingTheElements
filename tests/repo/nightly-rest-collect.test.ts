import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, readStatus, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { WEEKLY_REST_COLLECT_JOB, WEEKLY_REST_JOB, plannedJobs } from '../../tools/ci/nightly-install';
import { REST_SUBDIR } from '../../tools/ci/nightly-rest';
import { notRunStatus } from '../../tools/ci/nightly-status';
import { readNotices } from '../../tools/ci/red-notices';
import { evaluate, type SloFacts, type SloTable } from '../../tools/ci/slo-logic';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('d');
let dir: string;
let jsonTo: string | undefined;
let alarms: string[];
let watchers: number;
let results: unknown;
let code: number;

const gate = (): string => join(dir, 'gate');
const restDir = (): string => join(gate(), REST_SUBDIR);
let nowAt = new Date('2026-12-06T14:00:00Z');
const deps = (): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: gate(),
  now: () => nowAt,
  run: (cmd, args, _cwd, e): RunResult => {
    if (cmd === 'git' && args[0] === 'rev-parse') return { code: 0, stdout: `${SHA}\n`, stderr: '' };
    if (cmd !== 'corepack') return { code: 0, stdout: '', stderr: '' };
    if (args.includes('--pc-detach')) return { code: 0, stdout: 'detached: pnpm e2e:remote -- --pc-attach raw-5\n', stderr: 'queued raw-5\n' };
    if (!args.includes('--pc-attach')) return { code: 0, stdout: '', stderr: '' }; // precheck and other corepack calls
    jsonTo = e['PLAYWRIGHT_JSON_OUTPUT_FILE'];
    if (jsonTo) writeFileSync(jsonTo, JSON.stringify(results));
    return { code, stdout: '', stderr: 'e2e ran on: PC (queue job raw-5, full lane) -> exit 1\n' };
  },
  out: () => undefined,
  err: (s) => { process.stderr.write(s); },
  alarm: (l) => alarms.push(l),
  spawnDetached: () => { watchers++; },
});
const spec = (file: string, status: string): unknown => ({ file, specs: [{ title: `t ${file}`, file, line: 7, tests: [{ status }] }] });

beforeEach(() => {
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-rest-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
  nowAt = new Date('2026-12-06T14:00:00Z');
  alarms = [];
  watchers = 0;
  code = 1;
  results = { suites: [spec('zz-not-recorded.spec.ts', 'unexpected')] };
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('weekly rest tier is collected apart from the nightly', () => {
  it('submit --tier rest writes its own status dir, leaves nightly-status.json alone and starts no watcher', () => {
    expect(main(['submit', '--tier', 'rest'], deps())).toBe(0);
    expect(readStatus(restDir())).toMatchObject({ state: 'pending', tier: 'rest', rawId: 'raw-5' });
    expect(existsSync(join(gate(), 'nightly-status.json'))).toBe(false);
    expect(watchers).toBe(0);
  });
  it('collect --tier rest with an unrecorded red writes a rest row, a notice and a RED line, and never the nightly status', () => {
    main(['submit', '--tier', 'rest'], deps());
    expect(main(['collect', '--tier', 'rest'], deps())).toBe(0);
    expect(readStatus(restDir())).toMatchObject({ state: 'red', tier: 'rest' });
    expect(readStatus(restDir())?.unrecorded).toHaveLength(1);
    expect(readFileSync(join(restDir(), 'nightly-history.jsonl'), 'utf8')).toContain('"tier":"rest"');
    expect(readNotices(gate()).map((n) => n.failed.join())).toEqual([expect.stringContaining('rest:')]);
    expect(alarms).toHaveLength(1);
    expect(alarms[0]).toMatch(/RED stage=rest 1 unrecorded/);
    expect(existsSync(join(gate(), 'nightly-status.json'))).toBe(false);
  });
  it('a green rest run files nothing', () => {
    code = 0;
    results = { suites: [spec('a.spec.ts', 'expected')] };
    main(['submit', '--tier', 'rest'], deps());
    main(['collect', '--tier', 'rest'], deps());
    expect(readStatus(restDir())?.state).toBe('pass');
    expect(alarms).toEqual([]);
    expect(readNotices(gate())).toEqual([]);
  });
});

describe('submit-retry on the rest tier', () => {
  // The retry stops between 02:00 and 12:00 local: pin a local 14:00 so the test does not depend on the machine zone.
  const at14 = (): void => { nowAt = new Date(2026, 11, 6, 14, 0); };
  const failed = (d: string, tier?: 'rest'): void => {
    mkdirSync(d, { recursive: true });
    writeFileSync(join(d, 'nightly-status.json'), JSON.stringify(notRunStatus('a'.repeat(40), new Date(2026, 11, 6, 13).toISOString(), new Date(2026, 11, 6, 13, 30).toISOString(), 1, 'precheck failed at aaaaaaa; not submitted', '', tier)));
  };
  it('--tier rest retries inside the rest dir: nightly status untouched, no watcher', () => {
    at14();
    failed(restDir(), 'rest');
    expect(main(['submit-retry', '--tier', 'rest'], deps())).toBe(0);
    expect(readStatus(restDir())).toMatchObject({ state: 'pending', tier: 'rest', rawId: 'raw-5' });
    expect(existsSync(join(gate(), 'nightly-status.json'))).toBe(false);
    expect(existsSync(join(gate(), 'nightly-precheck-retry.json'))).toBe(false);
    expect(watchers).toBe(0);
  });
  it('an inherited rest tier (no --tier, failed row says rest) is routed the same way', () => {
    at14();
    failed(gate(), 'rest');
    expect(main(['submit-retry'], deps())).toBe(0);
    expect(readStatus(restDir())).toMatchObject({ state: 'pending', tier: 'rest' });
    expect(readStatus(gate())).toMatchObject({ state: 'not-run' });
    expect(watchers).toBe(0);
  });
});

describe('weekly rest collect job and SLO row', () => {
  it('a collect job follows the Sunday 10:00 submit the same day', () => {
    expect(plannedJobs([])).toContain(WEEKLY_REST_COLLECT_JOB);
    expect(WEEKLY_REST_COLLECT_JOB).toMatchObject({ subcommand: 'collect', weekday: 0, args: ['--tier', 'rest'] });
    expect(WEEKLY_REST_COLLECT_JOB.hour).toBeGreaterThan(WEEKLY_REST_JOB.hour);
  });

  const table = JSON.parse(readFileSync('tools/ci/slo.json', 'utf8')) as SloTable;
  // 2026-12-06 is a Sunday; Node-local offset 0 keeps the test independent of the machine zone.
  const ms = (y: number, mo: number, d: number, h: number): number => new Date(y, mo - 1, d, h).getTime();
  const rest = (now: number, r?: SloFacts['rest']) => evaluate({ nowMs: now, localOffsetMin: 0, mainLog: [], verdicts: [], rest: r }, table).find((f) => f.stage === 'rest');
  it('slo params match the weekly rest job', () => {
    expect(table.params).toMatchObject({ restDay: WEEKLY_REST_JOB.weekday, restHour: WEEKLY_REST_JOB.hour });
  });
  it('no rest status after the slot is a MISSED warn; within the grace window it is ok', () => {
    expect(rest(ms(2026, 12, 6, 15), { state: 'pass', startedMs: ms(2026, 11, 29, 10) })).toMatchObject({ missed: 0 }); // 15:00 is inside the grace of the Dec 6 slot: the Nov 29 slot is judged
    expect(rest(ms(2026, 12, 7, 9))).toMatchObject({ missed: 1, level: 'warn' });
    expect(rest(ms(2026, 12, 7, 9))?.cause).toMatch(/MISSED/);
  });
  it('a pending or not-run rest status past the grace is missed; a collected one serves the slot', () => {
    const slot = ms(2026, 12, 6, 10);
    const now = ms(2026, 12, 7, 9);
    expect(rest(now, { state: 'pending', startedMs: slot })).toMatchObject({ missed: 1, level: 'warn' });
    expect(rest(now, { state: 'not-run', startedMs: slot })).toMatchObject({ missed: 1 });
    expect(rest(now, { state: 'red', startedMs: slot })).toMatchObject({ missed: 0, level: 'ok' });
    expect(rest(now, { state: 'pass', startedMs: slot })).toMatchObject({ missed: 0 });
  });
  it('a status two weeks old is two misses', () => {
    expect(rest(ms(2026, 12, 7, 9), { state: 'pass', startedMs: ms(2026, 11, 22, 10) })).toMatchObject({ missed: 2, level: 'breach' });
  });
});
