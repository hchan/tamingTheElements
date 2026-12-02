import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EMPTY_STATUS } from '../../tools/ci/pc-gate-logic';
import { statusFile, status, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-down-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

const DOWN = 'PC down (unreachable): not running; do not fall back to the Mac (owner rule); retry later';

function mk(calls: string[], lines: string[]): Deps {
  const hit = (n: string) => (): Promise<never> => { calls.push(n); return Promise.reject(new Error(n)); };
  const q: GateQueue = { ready: () => { calls.push('ready'); return Promise.resolve(true); }, submit: hit('submit'), poll: hit('poll'), fetch: hit('fetch'), cancel: hit('cancel') };
  return {
    env: {}, repo: dir, dir, now: () => new Date(2026, 10, 30, 12, 0), mainSha: () => { calls.push('mainSha'); return 'a'.repeat(40); },
    prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s),
    pcDown: () => Promise.resolve(DOWN),
  };
}

describe('pc-gate follows the pc:probe verdict', () => {
  it('tick is a one-line no-op when the probe says down', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    expect(await tick(mk(calls, lines))).toBe(0);
    expect(calls).toEqual([]);
    expect(lines.join('')).toContain('pc-gate: PC down');
    expect(lines.join('').trim().split('\n')).toHaveLength(1);
  });
  it('status says down, never up, when the probe says down', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    await status(mk(calls, lines));
    const out = lines.join('');
    expect(out).toContain('pc-gate: PC down');
    expect(out).not.toContain('PC up');
  });
  it('status prints no stale or start-fresh hint while the PC is down', async () => {
    writeFileSync(statusFile(dir), JSON.stringify({ ...EMPTY_STATUS, sha: 'b'.repeat(40), state: 'red', updatedAt: new Date(2026, 10, 30, 8, 0).toISOString() }));
    const lines: string[] = [];
    await status(mk([], lines));
    const out = lines.join('');
    expect(out).toContain('pc-gate: PC down');
    expect(out).not.toContain('STALE:');
    expect(out).not.toContain('start fresh');
  });
});
