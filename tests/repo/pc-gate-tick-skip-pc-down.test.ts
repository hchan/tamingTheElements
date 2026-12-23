import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { statusFile, status, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';
import { scratchRoot } from './helpers/scratch-root';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-skip-down-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const NOW = new Date(2026, 11, 23, 12, 0);

function mk(calls: string[], lines: string[], down: boolean): Deps {
  const hit = (n: string) => (): Promise<never> => { calls.push(n); return Promise.reject(new Error(n)); };
  const q: GateQueue = { ready: () => { calls.push('ready'); return Promise.resolve(true); }, submit: hit('submit'), poll: hit('poll'), fetch: hit('fetch'), cancel: hit('cancel') };
  return {
    env: {}, repo: dir, dir, now: () => NOW, mainSha: () => 'a'.repeat(40),
    prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s),
    pcDown: () => Promise.resolve(down ? 'PC down (unreachable)' : undefined),
    pcProbeAt: () => NOW.getTime() - 42_000,
  };
}

describe('pc-gate tick with a cached down probe', () => {
  it('prints one skip line with the probe age and submits nothing', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    expect(await tick(mk(calls, lines, true))).toBe(0);
    expect(calls).toEqual([]);
    expect(lines.join('')).toBe('pc-gate: skip (pc down, probe 42s ago)\n');
  });
  it('status shows pc down, not running (stale), for a pending job', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: 'a'.repeat(40), state: 'pending', rawId: 'raw-1', pendingSince: NOW.getTime(), updatedAt: NOW.toISOString(), sentPriority: 'normal', queuePlace: 'running' }));
    const lines: string[] = [];
    await status(mk([], lines, true));
    const out = lines.join('');
    expect(out).toContain('queue place pc down');
    expect(out).not.toContain('running (stale)');
  });
});
