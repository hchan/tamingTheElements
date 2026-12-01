import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LOAD_SKIP, tick, type Deps, type GateQueue } from '../../tools/ci/pc-gate';

let dir: string;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'pc-gate-load-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

function mk(load1: number | undefined, calls: string[], lines: string[]): Deps {
  const hit = (n: string) => (): Promise<never> => { calls.push(n); return Promise.reject(new Error(n)); };
  const q: GateQueue = { ready: hit('ready'), submit: hit('submit'), poll: hit('poll'), fetch: hit('fetch'), cancel: hit('cancel') };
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
    expect(lines.join('')).toContain('skipped, Mac load1 28.0 >= 28');
  });
  it('a due gate submit runs at load1 30', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    await tick(mk(30, calls, lines)).catch(() => undefined);
    expect(lines.join('')).not.toContain('skipped, Mac load1');
    expect(calls).toContain('ready');
  });
  it('runs as before below the cap', async () => {
    const calls: string[] = [];
    const lines: string[] = [];
    await tick(mk(27.9, calls, lines)).catch(() => undefined);
    expect(calls).toContain('mainSha');
    expect(lines.join('')).not.toContain('skipped');
  });
});
