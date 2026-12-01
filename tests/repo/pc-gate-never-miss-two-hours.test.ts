import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submitPlan } from '../../tools/gpu-queue/client';
import { decide, EMPTY_STATUS, finish, missedSlots, type PcGateStatus } from '../../tools/ci/pc-gate-logic';
import { missedLine } from '../../tools/ci/pc-gate-notify';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pc-gate-2h-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

describe('submitPlan: pc-gate priority and lane by server caps', () => {
  it('top with raw-priority-top: --priority top in the requested lane', () => {
    expect(submitPlan('cpu-short', 'top', ['raw-priority', 'raw-priority-top'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'top'] });
  });
  it('top with only raw-priority: falls back to high', () => {
    expect(submitPlan('cpu-short', 'top', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
  });
  it('top with no priority cap: the lane builders do not use (cpu-full)', () => {
    expect(submitPlan('cpu-short', 'top', ['raw-e2e'])).toEqual({ lane: 'cpu-full', flags: [] });
    expect(submitPlan('cpu-short', 'top', undefined)).toEqual({ lane: 'cpu-full', flags: [] });
  });
  it('high and normal keep their old behaviour', () => {
    expect(submitPlan('cpu-short', 'high', ['raw-priority'])).toEqual({ lane: 'cpu-short', flags: ['--priority', 'high'] });
    expect(submitPlan('cpu-unit', 'normal', ['raw-e2e'])).toEqual({ lane: 'cpu-short', flags: [] });
  });
});

const pending = (sinceH: number, sinceM: number): PcGateStatus => ({ ...EMPTY_STATUS, sha: 'main1', state: 'pending', pendingSince: at(sinceH, sinceM).getTime(), lastSubmitAt: at(sinceH, sinceM).getTime(), lastGreenSha: 'g' });
const base = { mainSha: 'main1', nightly: 'idle' as const, optIn: true };

describe('decide: slot rollover', () => {
  it('pending from an earlier hour at the next slot: cancel-stale rollover', () => {
    expect(decide({ ...base, now: at(13, 0), status: pending(12, 8) })).toMatchObject({ action: 'cancel-stale', slotRollover: true });
  });
  it('pending from this hour: still collect', () => {
    expect(decide({ ...base, now: at(12, 40), status: pending(12, 8) }).action).toBe('collect');
  });
  it('no rollover inside the nightly window', () => {
    expect(decide({ ...base, now: at(23, 0), status: pending(22, 8) }).action).toBe('collect');
  });
});

async function runTick(now: Date, rawState: { queued: boolean }): Promise<{ cancelled: string[]; submits: string[]; status: ReturnType<typeof readStored> }> {
  const cancelled: string[] = [];
  const submits: string[] = [];
  const q: GateQueue = {
    ready: () => Promise.resolve(true),
    submit: (_i, _d, p) => { submits.push(p ?? 'normal'); return Promise.resolve('raw-new'); },
    poll: () => Promise.resolve(undefined),
    queued: () => Promise.resolve(rawState.queued),
    fetch: () => Promise.resolve(),
    cancel: (r) => { cancelled.push(r); return Promise.resolve(); },
  };
  writeFileSync(statusFile(dir), JSON.stringify({ ...pending(12, 8), rawId: 'raw-old', jobId: 'oldid', failed: [], freeze: { on: false, reason: '' } }));
  const d: Deps = { env: {}, repo: dir, dir, now: () => now, mainSha: () => 'main1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: () => undefined };
  await tick(d);
  return { cancelled, submits, status: readStored(dir) };
}

describe('tick at the next hourly slot', () => {
  it('a still-queued job is cancelled and resubmitted at top priority at once', async () => {
    const r = await runTick(at(13, 0), { queued: true });
    expect(r.cancelled).toEqual(['raw-old']);
    expect(r.submits).toEqual(['top']);
    expect(r.status).toMatchObject({ state: 'pending', rawId: 'raw-new' });
  });
  it('an executing job is never cancelled and nothing is submitted', async () => {
    const r = await runTick(at(13, 0), { queued: false });
    expect(r.cancelled).toEqual([]);
    expect(r.submits).toEqual([]);
    expect(r.status).toMatchObject({ state: 'pending', rawId: 'raw-old' });
  });
});

describe('missed-slot alarm', () => {
  const st = (h: number): Pick<PcGateStatus, 'sha' | 'lastSubmitAt' | 'lastVerdictAt'> => ({ sha: 'old', lastSubmitAt: at(h, 8).getTime(), lastVerdictAt: at(h, 8).getTime() });
  it('counts consecutive missed daytime slots', () => {
    expect(missedSlots(at(13, 5), st(9), 'main1')).toBe(3); // 10, 11, 12 missed
    expect(missedSlots(at(12, 5), st(9), 'main1')).toBe(2);
    expect(missedSlots(at(11, 5), st(9), 'main1')).toBe(1);
    expect(missedSlots(at(13, 5), st(12), 'main1')).toBe(0);
  });
  it('submissions without a verdict still raise MISSED; a verdict clears it', () => {
    const noVerdict = { sha: 'old', lastVerdictAt: at(9, 8).getTime(), lastSubmitAt: at(12, 8).getTime() }; // submitted every hour, never finished
    expect(missedSlots(at(13, 5), noVerdict, 'main1')).toBe(3);
    expect(missedSlots(at(13, 5), { ...noVerdict, lastVerdictAt: at(12, 40).getTime() }, 'main1')).toBe(0);
  });
  it('finish stamps lastVerdictAt on pass/red only, not on not-run', () => {
    const now = at(12, 30);
    const pend = { ...EMPTY_STATUS, state: 'pending' as const, sha: 's', lastVerdictAt: 5 };
    expect(finish(pend, { sha: 's', rc: 0, now }).lastVerdictAt).toBe(now.getTime());
    expect(finish(pend, { sha: 's', rc: 1, now, failed: ['a'] }).lastVerdictAt).toBe(now.getTime());
    expect(finish(pend, { sha: 's', rc: 93, now }).lastVerdictAt).toBe(5);
  });
  it('nothing owed when main is already tested', () => {
    expect(missedSlots(at(13, 5), { ...st(9), sha: 'main1' }, 'main1')).toBe(0);
  });
  it('the night is not a missed slot', () => {
    expect(missedSlots(at(8, 5), st(21), 'main1')).toBe(0);
  });
  it('line only from 2 slots, naming the count', () => {
    expect(missedLine(at(12, 5), 1, 'main1', null)).toBeNull();
    expect(missedLine(at(12, 5), 2, 'main1', at(9, 8).getTime())).toMatch(/pc-gate RED .*pc-gate MISSED 2 slots/);
  });
  it('tick writes the RED line once, even with the PC down', async () => {
    const file = join(dir, 'notify.log');
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: 'old', state: 'pass', lastSubmitAt: at(9, 8).getTime(), lastGreenSha: 'old', rawId: null, jobId: null, failure: null, updatedAt: at(9, 30).toISOString() }));
    const q: GateQueue = { ready: () => Promise.resolve(false), submit: () => Promise.reject(new Error('no')), poll: () => Promise.resolve(undefined), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() };
    const d: Deps = { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now: () => at(12, 5), mainSha: () => 'main1', prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: () => undefined, pcDown: () => Promise.resolve('PC down') };
    await tick(d);
    await tick(d);
    expect(existsSync(file)).toBe(true);
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('MISSED'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('pc-gate MISSED 2 slots');
  });
});
