import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { submitPlan } from '../../tools/gpu-queue/client';
import { decide, EMPTY_STATUS, type PcGateStatus } from '../../tools/ci/pc-gate-logic';
import { missedGateSlots } from '../../tools/ci/gate-miss';
import { missedLine } from '../../tools/ci/pc-gate-notify';
import { readStored, statusFile, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

const at = (h: number, m = 0): Date => new Date(2026, 11, 1, h, m);
let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-2h-')); });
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

describe('missed-slot alarm (verdict-based, owner 2026-12-01)', () => {
  // main1 landed 06:30 and was never given a pass/red verdict; the last verdict (06:00) tested 'old'. A submission at 09:08 produced no verdict.
  const mainLog = [{ sha: 'main1', ms: at(6, 30).getTime() }, { sha: 'old', ms: at(5, 0).getTime() }];
  const verdicts = [{ sha: 'old', endedMs: at(6, 0).getTime(), verdict: 'pass' }];
  const n = (now: Date, v = verdicts): number => missedGateSlots({ nowMs: now.getTime(), localOffsetMin: 0, mainLog, verdicts: v }).length;
  it('a submission without a verdict does not serve its slot', () => {
    expect(n(at(13, 5))).toBe(6); // 07..12 all lack a verdict, although 09:08 holds a submission (the old count said 3)
    expect(n(at(12, 5))).toBe(5);
  });
  it('a pass or red verdict inside a slot ends the streak', () => {
    expect(n(at(13, 5), [...verdicts, { sha: 'main1', endedMs: at(10, 40).getTime(), verdict: 'red' }])).toBe(0); // main1 tested
    expect(n(at(13, 5), [...verdicts, { sha: 'x', endedMs: at(10, 40).getTime(), verdict: 'pass' }])).toBe(2); // 11, 12 still owed
  });
  it('not-run and pending verdicts never serve a slot', () => {
    expect(n(at(13, 5), [...verdicts, { sha: 'main1', endedMs: at(10, 40).getTime(), verdict: 'not-run' }])).toBe(6);
  });
  it('the night is not a missed slot', () => {
    expect(n(at(8, 5), [{ sha: 'old', endedMs: at(21, 0).getTime() - 86_400_000, verdict: 'pass' }])).toBe(1); // only 07:00 is a daytime slot
  });
  it('line only from 2 slots, naming the count', () => {
    expect(missedLine(at(12, 5), 1, 'main1', null)).toBeNull();
    expect(missedLine(at(12, 5), 2, 'main1', at(9, 8).getTime())).toMatch(/pc-gate RED .*pc-gate MISSED 2 slots/);
  });
  it('tick writes the RED line once, even with the PC down', async () => {
    const file = join(dir, 'notify.log');
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: 'old', state: 'pass', lastSubmitAt: at(9, 8).getTime(), lastGreenSha: 'old', rawId: null, jobId: null, failure: null, updatedAt: at(9, 30).toISOString() }));
    const q: GateQueue = { ready: () => Promise.resolve(false), submit: () => Promise.reject(new Error('no')), poll: () => Promise.resolve(undefined), fetch: () => Promise.resolve(), cancel: () => Promise.resolve() };
    const d: Deps = { env: { TTE_GATE_NOTIFY_FILE: file }, repo: dir, dir, now: () => at(12, 5), mainSha: () => 'main1', gateFacts: () => ({ mainLog: [{ sha: 'main1', ms: at(6, 30).getTime() }, { sha: 'old', ms: at(5, 0).getTime() }], verdicts: [{ sha: 'old', endedMs: at(6, 0).getTime(), verdict: 'pass' }] }), prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: () => undefined, pcDown: () => Promise.resolve('PC down') };
    await tick(d);
    await tick(d);
    expect(existsSync(file)).toBe(true);
    const lines = readFileSync(file, 'utf8').split('\n').filter((l) => l.includes('MISSED'));
    expect(lines).toHaveLength(1);
    expect(lines[0]).toContain('pc-gate MISSED 5 slots');
  });
});
