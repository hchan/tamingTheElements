/** A completed tick that writes no status (main already tested, collect-only, PC down) still counts for the `no tick` alarm. */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { status, tick, TICK_LEASE_TTL_MS, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { releaseLease } from '../../tools/ci/lease';
import { acquireTickLease } from '../../tools/ci/tick-lock';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-tick-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const SHA = 'a'.repeat(40);
const at = (h: number, m = 0): Date => new Date(2026, 10, 27, h, m);
const STATUS = { sha: SHA, lastGreenSha: SHA, state: 'pass', updatedAt: at(10).toISOString() };
const statusText = (): string => readFileSync(join(dir, 'pc-gate-status.json'), 'utf8');

function mk(now: Date, lines: string[], over: Partial<Deps> = {}): Deps {
  const no = (): Promise<never> => Promise.reject(new Error('unexpected PC call'));
  const queue: GateQueue = { ready: () => Promise.resolve(false), submit: no, poll: no, fetch: no, cancel: no };
  return { env: {}, repo: dir, dir, worktreesDir: join(dir, 'none'), now: () => now, mainSha: () => SHA, prepare: () => undefined, queue, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s), ...over };
}

/** The alarm line `pc:gate status` prints at `now`, after whatever ticks ran before. */
async function alarm(now: Date): Promise<string | undefined> {
  const lines: string[] = [];
  await status(mk(now, lines));
  return lines.join('').split('\n').find((l) => l.startsWith('STALE: no tick'));
}

describe('pc-gate tick trace', () => {
  beforeEach(() => { writeFileSync(join(dir, 'pc-gate-status.json'), JSON.stringify(STATUS)); });

  it.each([
    ['main already tested', {}],
    ['collect-only under load', { load1: () => 30 }],
    ['PC down', { pcDown: () => Promise.resolve('down') }],
  ] as const)('%s: no alarm after it, and the status file is untouched', async (_name, over) => {
    const before = statusText();
    expect(await alarm(at(12))).toBe('STALE: no tick for 120 min');
    await tick(mk(at(11, 55), [], over));
    expect(await alarm(at(12))).toBeUndefined();
    expect(statusText()).toBe(before);
    expect(await alarm(at(13, 10))).toBe('STALE: no tick for 75 min');
  });

  it('a tick that crashes still alarms', async () => {
    await expect(tick(mk(at(11, 55), [], { mainSha: () => { throw new Error('boom'); } }))).rejects.toThrow('boom');
    expect(await alarm(at(12))).toBe('STALE: no tick for 120 min');
  });

  it('a tick turned away by a held lock still alarms', async () => {
    const held = acquireTickLease(join(dir, 'locks'), 'pc-gate-tick', { ttlHard: TICK_LEASE_TTL_MS, heartbeatMs: TICK_LEASE_TTL_MS / 3, log: () => undefined });
    expect(held).not.toBeNull();
    const lines: string[] = [];
    try {
      await tick(mk(at(11, 55), lines));
    } finally {
      if (held) releaseLease(held.lease);
    }
    expect(lines.join('')).toContain('another tick holds the lock');
    expect(await alarm(at(12))).toBe('STALE: no tick for 120 min');
  });
});
