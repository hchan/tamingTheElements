import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeSha } from './helpers/fake-sha';

// realRerun decides whether a red reproduces on rerun. child_process is mocked: no real git, vitest or PC is touched.
const cp = vi.hoisted(() => ({ spawn: vi.fn(), spawnSync: vi.fn() }));
vi.mock('node:child_process', () => cp);

import { RERUN_TIMEOUT_MS, classifyRed, realRerun } from '../../tools/ci/pc-gate-fallbacks';

const SHA = fakeSha('a');
const SPECS = ['tests/repo/x.test.ts'];

type Fake = EventEmitter & { pid: number };
function fakeChild(): Fake {
  return Object.assign(new EventEmitter(), { pid: 4242 });
}
const head = (h: string): void => { cp.spawnSync.mockReturnValue({ stdout: `${h}\n` }); };
/** a spawned child returns a child that closes with `code` on the next tick. */
const closesWith = (code: number | null): void => {
  cp.spawn.mockImplementation(() => {
    const c = fakeChild();
    setImmediate(() => c.emit('close', code));
    return c;
  });
};

let killSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  cp.spawn.mockReset();
  cp.spawnSync.mockReset();
  killSpy = vi.spyOn(process, 'kill').mockImplementation(() => true);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe('realRerun verdicts', () => {
  it('exit 1 (fails alone) is false, so the red stays real', async () => {
    head(SHA); closesWith(1);
    expect(await realRerun('/r', SHA)(SPECS)).toBe(false);
    expect((await classifyRed(SPECS, realRerun('/r', SHA)))?.verdict).toBe('real');
  });

  it('exit 0 (passes alone) is true, so the red is flaky', async () => {
    head(SHA); closesWith(0);
    expect(await realRerun('/r', SHA)(SPECS)).toBe(true);
    expect((await classifyRed(SPECS, realRerun('/r', SHA)))?.verdict).toBe('flaky');
  });

  it('runs vitest on the specs in the repo with the no-fallback env', async () => {
    head(SHA); closesWith(1);
    await realRerun('/r', SHA)(SPECS);
    const [cmd, args, opts] = cp.spawn.mock.calls[0] as [string, string[], { cwd: string; env: Record<string, string>; detached: boolean }];
    expect(cmd).toBe('corepack');
    expect(args).toContain('vitest');
    expect(args.slice(-1)).toEqual(SPECS);
    expect(opts.cwd).toBe('/r');
    expect(opts.detached).toBe(true);
    expect(opts.env.TTE_REQUIRE_FULL_GATE).toBe('1');
    expect(opts.env.TTE_CPU_FALLBACK_CMD).toBe('');
  });

  it.each([75, 76, 77, 127, 2, null])('exit %s (slot timeout, fallback, not found, killed) is undefined: neither flaky nor green', async (code) => {
    head(SHA); closesWith(code);
    expect(await realRerun('/r', SHA)(SPECS)).toBeUndefined();
    expect((await classifyRed(SPECS, realRerun('/r', SHA)))?.verdict).toBe('unknown');
  });

  it('a spawn error (command missing) is undefined, not flaky', async () => {
    head(SHA);
    cp.spawn.mockImplementation(() => {
      const c = fakeChild();
      setImmediate(() => c.emit('error', new Error('ENOENT')));
      return c;
    });
    expect(await realRerun('/r', SHA)(SPECS)).toBeUndefined();
  });

  it('a hung rerun is killed at the timeout and reads as undefined even if it then exits 1', async () => {
    vi.useFakeTimers();
    head(SHA);
    const child = fakeChild();
    cp.spawn.mockReturnValue(child);
    const p = realRerun('/r', SHA)(SPECS);
    await vi.advanceTimersByTimeAsync(RERUN_TIMEOUT_MS);
    expect(killSpy).toHaveBeenCalledWith(-4242, 'SIGTERM');
    child.emit('close', 1);
    expect(await p).toBeUndefined();
  });

  it('a timed-out rerun that exits 0 after SIGTERM is still undefined, never flaky', async () => {
    vi.useFakeTimers();
    head(SHA);
    const child = fakeChild();
    cp.spawn.mockReturnValue(child);
    const p = realRerun('/r', SHA)(SPECS);
    await vi.advanceTimersByTimeAsync(RERUN_TIMEOUT_MS);
    child.emit('close', 0);
    expect(await p).toBeUndefined();
  });
});

describe('realRerun sha guard', () => {
  it.each([['HEAD differs', 'b'.repeat(40), SHA], ['no sha', SHA, null]])('%s: undefined and nothing is spawned', async (_n, h, sha) => {
    head(h);
    expect(await realRerun('/r', sha)(SPECS)).toBeUndefined();
    expect(cp.spawn).not.toHaveBeenCalled();
  });
});
