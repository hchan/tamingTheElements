import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOAD_SKIP, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

/** Fixture root under .scratch (repo rule: no OS temp dir). */

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-load-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(load1: number | undefined, calls: string[], lines: string[]): Deps {
  const hit = (n: string) => (): Promise<never> => { calls.push(n); return Promise.reject(new Error(n)); };
  // The PC reports not ready: tick stops cleanly after the probe, so a rejection is always a real stub gap.
  const ready = (): Promise<boolean> => { calls.push('ready'); return Promise.resolve(false); };
  const q: GateQueue = { ready, submit: hit('submit'), poll: hit('poll'), fetch: hit('fetch'), cancel: hit('cancel') };
  return {
    env: {}, repo: dir, dir, now: () => new Date(2026, 10, 27, 12, 0), mainSha: () => { calls.push('mainSha'); return 'a'.repeat(40); },
    prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s),
    ...(load1 === undefined ? {} : { load1: () => load1 }),
  };
}

describe('pc-gate tick under load', () => {
  it('skips every call and says why at load1 >= 28', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    // Nothing due: main's sha was already tested.
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: 'a'.repeat(40), state: 'green' }));
    expect(await tick(mk(LOAD_SKIP, calls, lines))).toBe(0);
    expect(calls.filter((c) => c !== 'mainSha')).toEqual([]);
    expect(lines.join('')).toContain('Mac load1 28.0 >= 28: collect-only');
  });
  it('at load1 32.6 a pending finished job is collected and nothing is submitted', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    // Main's sha is already tested elsewhere and a job for another sha is pending: not a due submit, but a collect.
    writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify({ sha: 'b'.repeat(40), state: 'pending', rawId: 'raw1', jobId: 'job1', pendingSince: new Date(2026, 10, 27, 11, 55).getTime(), updatedAt: new Date(2026, 10, 27, 11, 55).toISOString() }));
    const d = mk(32.6, calls, lines);
    d.queue.poll = (id) => { calls.push('poll'); return Promise.resolve(id === 'raw1' ? 0 : undefined); };
    await tick(d);
    const out = lines.join('');
    expect(out).toContain('load1 32.6 >= 28: collect-only');
    expect(calls).toContain('poll');
    expect(calls).not.toContain('submit');
    expect(calls).not.toContain('cancel');
  });
  it('a due gate submit runs at load1 30', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    await tick(mk(30, calls, lines));
    expect(lines.join('')).not.toContain('skipped, Mac load1');
    expect(calls).toContain('ready');
  });
  it('runs as before below the cap', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    await tick(mk(27.9, calls, lines));
    expect(calls).toContain('mainSha');
    expect(lines.join('')).not.toContain('skipped');
  });
});

describe('pc-gate tick rejection is not swallowed', () => {
  it('an unexpected stub failure rejects tick, so the cases above would fail', async () => {
    const d = mk(27.9, [], []);
    d.mainSha = () => { throw new Error('stub drift'); };
    await expect(tick(d)).rejects.toThrow('stub drift');
  });
});
