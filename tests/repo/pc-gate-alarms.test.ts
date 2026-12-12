import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emitMissedAlarm, emitNotices, emitSloBreaches, emitStalledAlarms, missedUnknownLine } from '../../tools/ci/pc-gate-alarms';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { readStored, statusFile, writeStored, type StoredStatus } from '../../tools/ci/pc-gate-store';
import type { Deps, GateQueue } from '../../tools/ci/pc-gate';
import { scratchDir } from './helpers/scratch-root';

const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
let dir: string;
let file: string;
let out: string[];
beforeEach(() => { dir = scratchDir('pc-gate-alarms-'); file = join(dir, 'q', 'notify.log'); out = []; });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const queue: GateQueue = {
  ready: () => Promise.resolve(true), submit: () => Promise.resolve('raw'), poll: () => Promise.resolve(undefined),
  queued: () => Promise.resolve(true), fetch: () => Promise.resolve(), cancel: () => Promise.resolve(),
};
function deps(now: Date, over: Partial<Deps> = {}): Deps {
  return { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now: () => now, mainSha: () => 'main1234567', prepare: () => undefined, queue, optIn: () => true, newId: () => 'id1', out: (s) => { out.push(s); }, ...over };
}
const base = (o: Partial<StoredStatus> = {}): StoredStatus => ({ ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', failure: null, ...o });
const lines = (): string[] => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean) : []);
const failure = (detail: string[]): StoredStatus['failure'] => ({ sha: 'abc1234', stage: 'lint', detail, tail: [] }) as unknown as StoredStatus['failure'];

describe('emitNotices', () => {
  it('writes nothing with no notify file (no HOME, no override)', () => {
    emitNotices(deps(at(12), { env: {} }), base({ state: 'red', sha: 'abc1234' }));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('red: one RED line plus a heartbeat, keys persisted', () => {
    emitNotices(deps(at(12)), base({ state: 'red', sha: 'abc1234def', jobId: 'job9', failed: ['lint'] }));
    const l = lines();
    expect(l).toHaveLength(2);
    expect(l[0]).toContain('pc-gate RED sha=abc1234 stage=lint');
    expect(l[0]).toContain(join('pc-gate', 'job9', 'out', 'output.log'));
    expect(l[1]).toContain('HEARTBEAT');
    const s = readStored(dir);
    expect(s.notifiedKey).toBe('red:abc1234def:lint');
    expect(s.heartbeatAt).toBe(at(12).getTime());
  });
  it('uses failure.rawId for the log path when there is no jobId', () => {
    const f = { ...failure([]), rawId: 'raw7' } as StoredStatus['failure'];
    emitNotices(deps(at(12)), base({ state: 'red', sha: 'abc1234', failure: f }));
    expect(lines()[0]).toContain(join('pc-gate', 'raw7', 'out', 'output.log'));
  });
  it('same state again: no new state line, no second heartbeat', () => {
    emitNotices(deps(at(12)), base({ state: 'red', sha: 'abc1234', failed: ['lint'] }));
    emitNotices(deps(at(12, 5)), readStored(dir));
    expect(lines()).toHaveLength(2);
  });
  it('first sighting of a pass records the key silently (heartbeat only)', () => {
    emitNotices(deps(at(12)), base({ state: 'pass', sha: 'g1' }));
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain('HEARTBEAT');
    expect(readStored(dir).notifiedKey).toBe('green:g1');
  });
  it('pass after red writes a GREEN line', () => {
    emitNotices(deps(at(12)), base({ state: 'red', sha: 'abc1234', failed: ['lint'] }));
    emitNotices(deps(at(12, 5)), { ...readStored(dir), state: 'pass', sha: 'g2' });
    expect(lines().some((l) => l.includes('pc-gate GREEN sha=g2'))).toBe(true);
  });
  it('pending with a fresh heartbeat: nothing written and nothing stored', () => {
    emitNotices(deps(at(12)), base({ state: 'pending', sha: 'p1', heartbeatAt: at(11).getTime() }));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('keeps the old notifiedKey when only the heartbeat is due', () => {
    emitNotices(deps(at(12)), base({ state: 'pending', sha: 'p1', notifiedKey: 'old' }));
    expect(lines()).toHaveLength(1);
    expect(readStored(dir).notifiedKey).toBe('old');
  });
  it('reports an unreadable status file once', () => {
    writeFileSync(statusFile(dir), '{not json');
    emitNotices(deps(at(12)), base({ state: 'pending', sha: 'p1', heartbeatAt: at(11).getTime() }));
    emitNotices(deps(at(12, 1)), base({ state: 'pending', sha: 'p1', heartbeatAt: at(11).getTime() }));
    expect(lines().filter((l) => l.includes('unreadable status'))).toHaveLength(1);
  });
  it('redacts secrets in the written lines', () => {
    const secret = 'sk-ant-abcdefgh1234';
    emitNotices(deps(at(12)), base({ state: 'red', sha: 'abc1234', failed: ['lint'], failure: failure([`key ${secret} failed`]) }));
    expect(lines().length).toBeGreaterThan(0);
    expect(lines().join('\n')).not.toContain(secret);
  });
  it('never throws: a notify path under a file reports on out', () => {
    writeFileSync(join(dir, 'blocker'), 'x');
    const bad = join(dir, 'blocker', 'sub', 'n.log');
    expect(() => { emitNotices(deps(at(12), { env: { TTE_GATE_NOTIFY_FILE: bad } }), base({ state: 'red', sha: 'a', failed: ['x'] })); }).not.toThrow();
    expect(out.join('')).toContain('pc-gate: notify failed (');
  });
});

describe('missedUnknownLine', () => {
  it('names the error and the 7-char main sha', () => {
    expect(missedUnknownLine(at(12), 'boom', 'abcdef0123')).toBe(`${at(12).toISOString()} pc-gate RED stage=missed pc-gate MISSED UNKNOWN (git log of main failed: boom), main=abcdef0`);
  });
  it('uses ? for an unknown main', () => {
    expect(missedUnknownLine(at(12), 'e', null)).toContain('main=?');
  });
});

describe('emitMissedAlarm', () => {
  const owed = { mainLog: [{ sha: 'main1234567', ms: at(8).getTime() }], verdicts: [] };
  it('no notify file: nothing', () => {
    emitMissedAlarm(deps(at(14, 30), { env: {}, gateFacts: () => owed }));
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('no gateFacts: no alarm, no write (key null equals stored null)', () => {
    emitMissedAlarm(deps(at(14, 30)));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('writes one MISSED line once per (count, last submit)', () => {
    const d = deps(at(14, 30), { gateFacts: () => owed });
    emitMissedAlarm(d);
    emitMissedAlarm(d);
    const l = lines();
    expect(l).toHaveLength(1);
    expect(l[0]).toMatch(/pc-gate RED stage=missed pc-gate MISSED \d+ slots .*main=main123 last submit never/);
    expect(readStored(dir).missedKey).toMatch(/^missed:\d+:0$/);
  });
  it('a new last submit re-keys and writes again', () => {
    emitMissedAlarm(deps(at(14, 30), { gateFacts: () => owed }));
    writeStored(dir, { ...readStored(dir), lastSubmitAt: at(9).getTime() });
    emitMissedAlarm(deps(at(14, 30), { gateFacts: () => owed }));
    expect(lines()).toHaveLength(2);
    expect(lines()[1]).toContain(at(9).toISOString());
  });
  it('a verdict on the owed slots clears the key without a line', () => {
    emitMissedAlarm(deps(at(14, 30), { gateFacts: () => owed }));
    emitMissedAlarm(deps(at(14, 30), { gateFacts: () => ({ mainLog: [], verdicts: [] }) }));
    expect(lines()).toHaveLength(1);
    expect(readStored(dir).missedKey).toBeNull();
  });
  it('an unknown main log writes UNKNOWN once', () => {
    const d = deps(at(14, 30), { gateFacts: () => ({ error: 'fatal: bad' }) });
    emitMissedAlarm(d);
    emitMissedAlarm(d);
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain('MISSED UNKNOWN (git log of main failed: fatal: bad)');
    expect(readStored(dir).missedKey).toBe('missed:unknown');
  });
  it('accepts an injected localOffsetMin', () => {
    emitMissedAlarm(deps(at(14, 30), { gateFacts: () => owed, localOffsetMin: () => 0 }));
    expect(lines().length).toBeGreaterThan(0);
  });
  it('never throws: reports on out', () => {
    emitMissedAlarm(deps(at(14, 30), { mainSha: () => { throw new Error('git gone'); }, gateFacts: () => owed }));
    expect(out.join('')).toContain('pc-gate: missed-slot alarm failed (git gone)');
  });
});

describe('emitSloBreaches', () => {
  const slo = (findings: unknown): void => { mkdirSync(dir, { recursive: true }); writeFileSync(join(dir, 'slo-status.json'), JSON.stringify({ findings })); };
  const breach = { stage: 'gate', missed: 3, level: 'breach', cause: 'pc down' };
  it('no notify file: nothing', () => {
    slo([breach]);
    emitSloBreaches(deps(at(12), { env: {} }));
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('no slo file: no lines, no write', () => {
    emitSloBreaches(deps(at(12)));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('writes a breach line once and stores the key', () => {
    slo([breach, { stage: 'x', missed: 1, level: 'ok' }]);
    emitSloBreaches(deps(at(12)));
    emitSloBreaches(deps(at(12, 5)));
    expect(lines()).toEqual([`${at(12).toISOString()} pc-gate SLO BREACH gate missed=3 pc down`]);
    expect(readStored(dir).sloKeys).toEqual(['gate:3']);
  });
  it('a grown count fires again; an ack clears the key so it can fire later', () => {
    slo([breach]);
    emitSloBreaches(deps(at(12)));
    slo([{ ...breach, missed: 4 }]);
    emitSloBreaches(deps(at(13)));
    expect(lines()).toHaveLength(2);
    slo([{ ...breach, missed: 4, acked: true }]);
    emitSloBreaches(deps(at(14)));
    expect(readStored(dir).sloKeys).toEqual([]);
    expect(lines()).toHaveLength(2);
  });
  it('unparsable file: silent, state untouched', () => {
    writeFileSync(join(dir, 'slo-status.json'), '{nope');
    emitSloBreaches(deps(at(12)));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it.each([['null', 'null'], ['findings not an array', '{"findings":3}'], ['missing findings', '{}']])('shapeless file (%s): silent', (_n, text) => {
    writeFileSync(join(dir, 'slo-status.json'), text);
    emitSloBreaches(deps(at(12)));
    expect(existsSync(file)).toBe(false);
    expect(existsSync(statusFile(dir))).toBe(false);
  });
  it('never throws: a notify path under a file reports on out', () => {
    slo([breach]);
    writeFileSync(join(dir, 'blocker'), 'x');
    emitSloBreaches(deps(at(12), { env: { TTE_GATE_NOTIFY_FILE: join(dir, 'blocker', 's', 'n.log') } }));
    expect(out.join('')).toContain('pc-gate: slo notify failed (');
  });
});

describe('emitStalledAlarms', () => {
  const stored = (o: Partial<StoredStatus>): void => { writeStored(dir, base(o)); };
  const submitted = at(12, 1).getTime();
  it('no notify file: nothing', () => {
    stored({ state: 'not-run', notRunStreak: 3 });
    emitStalledAlarms(deps(at(12, 10), { env: {} }));
    expect(existsSync(file)).toBe(false);
  });
  it('healthy and no stale: no lines', () => {
    stored({ state: 'pass', sha: 'main1234567', lastSubmitAt: submitted });
    emitStalledAlarms(deps(at(12, 50)));
    expect(existsSync(file)).toBe(false);
  });
  it('a streak writes one line per slot and dedupes within it', () => {
    stored({ state: 'not-run', sha: 'main1234567', notRunStreak: 2, lastSubmitAt: submitted });
    emitStalledAlarms(deps(at(12, 10)));
    emitStalledAlarms(deps(at(12, 20)));
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain('stage=stalled 2 gate runs in a row');
    expect(readStored(dir).stalledKeys).toHaveLength(1);
  });
  it('the next slot alarms again and drops the old slot keys', () => {
    stored({ state: 'not-run', sha: 'main1234567', notRunStreak: 2, lastSubmitAt: at(13, 1).getTime() });
    emitStalledAlarms(deps(at(12, 10)));
    emitStalledAlarms(deps(at(13, 10)));
    expect(lines()).toHaveLength(2);
    expect(readStored(dir).stalledKeys).toEqual([`${String(at(13).getTime())}:streak`]);
  });
  it('past :45 with no submit writes a nosubmit line', () => {
    stored({ state: 'pass', sha: 'old', lastSubmitAt: at(11, 5).getTime() });
    emitStalledAlarms(deps(at(12, 46)));
    expect(lines()[0]).toContain('no gate submitted this slot by :46');
  });
  it('a watchdog kill adds a watchdog line once per slot', () => {
    stored({ state: 'pass', sha: 'main1234567', lastSubmitAt: submitted });
    emitStalledAlarms(deps(at(12, 10)), 240_000);
    emitStalledAlarms(deps(at(12, 11)), 240_000);
    expect(lines()).toHaveLength(1);
    expect(lines()[0]).toContain('stage=watchdog tick exited by the watchdog after 240000 ms');
  });
  it('a stale verdict writes one stale-verdict line per episode and keeps its key out of stalledKeys', () => {
    stored({ state: 'pending', sha: 'old', pendingSince: at(8, 0).getTime(), lastSubmitAt: at(8, 0).getTime(), lastGreenSha: 'g0' });
    emitStalledAlarms(deps(at(12, 10)));
    const stale = lines().filter((l) => l.includes('stage=stale-verdict'));
    expect(stale).toHaveLength(1);
    expect(stale[0]).not.toContain('stage=stalled');
    const s = readStored(dir);
    expect(s.staleKey).toBe('main1234567:g0');
    expect((s.stalledKeys ?? []).some((k) => k.endsWith(':stale-verdict'))).toBe(false);
    emitStalledAlarms(deps(at(12, 20)));
    expect(lines().filter((l) => l.includes('stage=stale-verdict'))).toHaveLength(1);
  });
  it('a resolved stale episode clears staleKey without a line', () => {
    stored({ state: 'pending', sha: 'old', pendingSince: at(8, 0).getTime(), lastSubmitAt: at(8, 0).getTime(), lastGreenSha: 'g0' });
    emitStalledAlarms(deps(at(12, 10)));
    const n = lines().length;
    writeStored(dir, { ...readStored(dir), state: 'pass', sha: 'main1234567', lastSubmitAt: submitted, pendingSince: null });
    emitStalledAlarms(deps(at(12, 20)));
    expect(lines()).toHaveLength(n);
    expect(readStored(dir).staleKey).toBeNull();
  });
  it('accepts an injected localOffsetMin', () => {
    stored({ state: 'not-run', sha: 'main1234567', notRunStreak: 2, lastSubmitAt: submitted });
    emitStalledAlarms(deps(at(12, 10), { localOffsetMin: () => 0 }));
    expect(lines()).toHaveLength(1);
  });
  it('quiet inside the nightly window', () => {
    stored({ state: 'not-run', sha: 'main1234567', notRunStreak: 5 });
    emitStalledAlarms(deps(at(23, 50)));
    expect(existsSync(file)).toBe(false);
  });
  it('never throws: reports on out', () => {
    stored({ state: 'not-run', notRunStreak: 2 });
    emitStalledAlarms(deps(at(12, 10), { mainSha: () => { throw new Error('nope'); } }));
    expect(out.join('')).toContain('pc-gate: stalled alarm failed (nope)');
  });
});
