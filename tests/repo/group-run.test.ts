/** tools/ci/group-run.ts: how the exit code, signal and error combine into the emitted JSON line (fake child, no real process). */
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Fake = EventEmitter & { pid: number; stdout: EventEmitter; stderr: EventEmitter };
let child: Fake;
const spawnMock = vi.fn();
vi.mock('node:child_process', () => ({ spawn: (...a: unknown[]): unknown => spawnMock(...a) as unknown }));

interface Result {
  code: number;
  signal: string | null;
  timedOut: boolean;
  error: string;
  stdout: string;
  stderr: string;
}

let lines: string[];
let killSpy: ReturnType<typeof vi.spyOn>;

/** Load the script with the given argv (it runs at import time) and return nothing; drive `child` afterwards. */
async function load(argv: string[]): Promise<void> {
  vi.resetModules();
  const saved = process.argv;
  process.argv = ['node', 'group-run.ts', ...argv];
  try {
    await import('../../tools/ci/group-run');
  } finally {
    process.argv = saved;
  }
}

const last = (): Result => JSON.parse(lines.at(-1) ?? '{}') as Result;

beforeEach(() => {
  lines = [];
  child = Object.assign(new EventEmitter(), { pid: 4242, stdout: new EventEmitter(), stderr: new EventEmitter() });
  spawnMock.mockReset().mockImplementation(() => child);
  vi.spyOn(process.stdout, 'write').mockImplementation(((s: string) => {
    lines.push(s);
    return true;
  }) as never);
  killSpy = vi.spyOn(process, 'kill').mockImplementation((() => true) as never);
});
afterEach(() => vi.restoreAllMocks());

describe('group-run exit code combination', () => {
  it('reports usage error code 2 when arguments are missing, without spawning', async () => {
    await load(['/cwd']);
    expect(last().code).toBe(2);
    expect(last().error).toContain('usage');
    expect(spawnMock).not.toHaveBeenCalled();
  });

  it('passes through a normal exit code, captures output and kills stragglers', async () => {
    await load(['/cwd', '1000', 'x']);
    child.stdout.emit('data', Buffer.from('out'));
    child.stderr.emit('data', Buffer.from('err'));
    child.emit('close', 3, null);
    expect(last()).toMatchObject({ code: 3, signal: null, timedOut: false, error: '', stdout: 'out', stderr: 'err' });
    expect(killSpy).toHaveBeenCalledWith(-4242, 'SIGKILL');
  });

  it('keeps exit code 0', async () => {
    await load(['/cwd', '1000', 'x']);
    child.emit('close', 0, null);
    expect(last().code).toBe(0);
  });

  it('maps a null code to 1 on a signal kill without spawn error', async () => {
    await load(['/cwd', '1000', 'x']);
    child.emit('close', null, 'SIGTERM');
    expect(last()).toMatchObject({ code: 1, signal: 'SIGTERM', error: '' });
  });

  it('maps a null code to 127 when the spawn errored', async () => {
    await load(['/cwd', '1000', 'nope']);
    child.emit('error', new Error('ENOENT'));
    child.emit('close', null, null);
    expect(last()).toMatchObject({ code: 127, error: 'ENOENT' });
  });

  it('keeps a real exit code even when an error was recorded', async () => {
    await load(['/cwd', '1000', 'x']);
    child.emit('error', new Error('boom'));
    child.emit('close', 5, null);
    expect(last()).toMatchObject({ code: 5, error: 'boom' });
  });

  it('sets timedOut and kills the group when the cap elapses', async () => {
    vi.useFakeTimers();
    try {
      await load(['/cwd', '50', 'x']);
      vi.advanceTimersByTime(60);
      expect(killSpy).toHaveBeenCalledWith(-4242, 'SIGKILL');
      child.emit('close', null, 'SIGKILL');
      expect(last()).toMatchObject({ code: 1, signal: 'SIGKILL', timedOut: true });
    } finally {
      vi.useRealTimers();
    }
  });

  it('caps each stream to its last 4 MB', async () => {
    await load(['/cwd', '1000', 'x']);
    child.stdout.emit('data', Buffer.from('a'.repeat(4 * 1024 * 1024)));
    child.stdout.emit('data', Buffer.from('tail'));
    child.emit('close', 0, null);
    expect(last().stdout.length).toBe(4 * 1024 * 1024);
    expect(last().stdout.endsWith('tail')).toBe(true);
  });
});
