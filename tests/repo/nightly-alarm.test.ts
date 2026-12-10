import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fileAlarmWriter, lostAlarm, notRunAlarm } from '../../tools/ci/nightly-alarm';
import { collect, submit, type Deps, type RunResult } from '../../tools/ci/nightly-e2e';
import { fakeSha } from './helpers/fake-sha';

const SHA = fakeSha('d');
const MATCH = /RED|GREEN|HEARTBEAT|MISSED|SLO BREACH|silence/;
let dir: string;
let jsonTo: string | undefined;
let lines: string[];

const ok = (stdout = '', stderr = ''): RunResult => ({ code: 0, stdout, stderr });
const deps = (run: (cmd: string, args: readonly string[]) => RunResult): Deps => ({
  env: {},
  repo: join(dir, 'repo'),
  statusDir: join(dir, 'gate'),
  now: () => new Date('2026-11-20T06:00:00Z'),
  run: (cmd, args, _cwd, e) => {
    jsonTo = e['PLAYWRIGHT_JSON_OUTPUT_FILE'] ?? jsonTo;
    return run(cmd, args);
  },
  out: () => undefined,
  err: () => undefined,
  alarm: (l) => lines.push(l),
});
const base = (over: (cmd: string, args: readonly string[]) => RunResult | undefined = () => undefined) => (cmd: string, args: readonly string[]): RunResult => {
  const o = over(cmd, args);
  if (o) return o;
  if (cmd === 'git' && args[0] === 'rev-parse') return ok(`${SHA}\n`);
  if (cmd === 'corepack' && args.includes('tsx')) return ok('detached: pnpm e2e:remote -- --pc-attach raw-9 | --pc-cancel raw-9\n', 'queued raw-9 in cpu-full\n');
  return ok();
};

beforeEach(() => {
  lines = [];
  jsonTo = undefined;
  mkdirSync(resolve('.scratch'), { recursive: true });
  dir = mkdtempSync(join(resolve('.scratch'), 'nightly-alarm-'));
  mkdirSync(join(dir, 'repo', '.scratch', 'nightly-wt'), { recursive: true });
});
afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

describe('nightly alarms', () => {
  it('formats lines the Monitor grep matches', () => {
    const at = new Date('2026-11-20T06:00:00Z');
    expect(notRunAlarm(at, 'precheck failed at abc1234')).toMatch(MATCH);
    expect(lostAlarm(at, 93, 'free RAM 425 MB')).toContain('exit 93');
    expect(lostAlarm(at, null, 'x')).toContain('exit unknown');
  });
  it('precheck failure writes one RED not-run line', () => {
    submit(deps(base((cmd, args) => (cmd === 'corepack' && args.includes('gate:commit') ? { code: 1, stdout: '', stderr: 'red' } : undefined))));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('RED stage=nightly not-run: precheck failed at');
  });
  it('a PC job lost with exit 93 writes one RED line with the code', () => {
    submit(deps(base()));
    lines.length = 0;
    collect(deps((cmd) => (cmd === 'corepack' ? { code: 93, stdout: '', stderr: 'job lost' } : ok())));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(/RED stage=nightly lost: exit 93 \(.*free RAM \d+ MB\)/);
  });
  it('a passing run writes no line', () => {
    submit(deps(base()));
    collect(deps((cmd) => {
      if (cmd !== 'corepack') return ok();
      if (jsonTo) writeFileSync(jsonTo, JSON.stringify({ suites: [{ file: 'a', specs: [{ title: 't', file: 'a', line: 1, tests: [{ status: 'expected' }] }] }] }));
      return ok();
    }));
    expect(lines).toEqual([]);
  });
  it('fileAlarmWriter copies the line to stderr when there is no notify file', () => {
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      fileAlarmWriter({})('X RED stage=nightly lost');
      expect(spy.mock.calls.map((c) => String(c[0])).join('')).toContain('nightly-alarm: undelivered: X RED stage=nightly lost');
    } finally {
      spy.mockRestore();
    }
  });
  it('fileAlarmWriter prints the write error and the line when the notify path is unwritable', () => {
    const blocker = join(dir, 'blocker');
    writeFileSync(blocker, 'file');
    const spy = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    try {
      fileAlarmWriter({ TTE_GATE_NOTIFY_FILE: join(blocker, 'sub', 'n.log'), HOME: dir })('Y RED lost');
      const out = spy.mock.calls.map((c) => String(c[0])).join('');
      expect(out).toContain('nightly-alarm: undelivered: Y RED lost');
      expect(out).toContain('write failed:');
    } finally {
      spy.mockRestore();
    }
  });
});
