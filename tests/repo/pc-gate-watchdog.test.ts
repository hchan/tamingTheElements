import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main, tickMaxMs, TICK_MAX_MS, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

/** Fixture root under .scratch (repo rule: no OS temp dir). */
const scratchRoot = (): string => { mkdirSync(resolve('.scratch'), { recursive: true }); return resolve('.scratch'); };

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(scratchRoot(), 'pc-gate-wd-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(env: Deps['env'], lines: string[], exit: (c: number) => void): Deps {
  const never = (): Promise<never> => new Promise(() => undefined);
  const q: GateQueue = { ready: () => Promise.resolve(true), submit: never, poll: never, fetch: never, cancel: never };
  return {
    env, repo: dir, dir, now: () => new Date(2026, 10, 30, 12, 0), mainSha: () => 'a'.repeat(40),
    prepare: () => undefined, queue: q, optIn: () => true, newId: () => 'id1', out: (s) => lines.push(s),
    pcDown: never, exit,
  };
}

describe('pc-gate tick watchdog', () => {
  it('exits with a WATCHDOG line when the probe never resolves', async () => {
    const lines: string[] = [];
    const code = await new Promise<number>((res) => {
      void main(['tick'], mk({ TTE_TICK_MAX_MS: '100' }, lines, res));
    });
    expect(code).toBe(124);
    expect(lines.join('')).toContain('pc-gate: WATCHDOG exit after 100 ms');
  });
  it('parses the override leniently', () => {
    expect(tickMaxMs({})).toBe(TICK_MAX_MS);
    expect(tickMaxMs({ TTE_TICK_MAX_MS: 'abc' })).toBe(TICK_MAX_MS);
    expect(tickMaxMs({ TTE_TICK_MAX_MS: '-5' })).toBe(TICK_MAX_MS);
    expect(tickMaxMs({ TTE_TICK_MAX_MS: '250' })).toBe(250);
  });
});
