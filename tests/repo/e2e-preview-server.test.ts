import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { raceChildExit } from '../e2e/support/child-exit';
import { describeBuildFailure } from '../e2e/support/preview-server';

describe('e2e preview server: build failure message', () => {
  it('names the spawn error when status is null', () => {
    expect(describeBuildFailure({ status: null, error: new Error('spawn corepack ENOENT') })).toMatch(/spawn corepack ENOENT/);
  });
  it('names the signal', () => {
    expect(describeBuildFailure({ status: null, signal: 'SIGKILL' })).toMatch(/SIGKILL/);
  });
  it('names the status', () => {
    expect(describeBuildFailure({ status: 2 })).toMatch(/status 2/);
  });
});

describe('e2e preview server helper: fail fast on early exit', () => {
  it('rejects naming the exit code when the child exits at once', async () => {
    const child = spawn(process.execPath, ['-e', 'process.exit(7)'], { stdio: 'ignore', timeout: 20_000 });
    const never = new Promise<void>(() => undefined);
    await expect(raceChildExit(child, never, 'vite preview')).rejects.toThrow(/vite preview exited early \(code 7/);
  });

  it('rejects for a child that already exited before the race starts', async () => {
    const child = spawn(process.execPath, ['-e', 'process.exit(3)'], { stdio: 'ignore', timeout: 20_000 });
    await new Promise((r) => child.once('exit', r));
    await expect(raceChildExit(child, new Promise<void>(() => undefined), 'p')).rejects.toThrow(/code 3/);
  });

  it('resolves with the ready value while the child lives', async () => {
    const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore', timeout: 20_000 });
    try {
      await expect(raceChildExit(child, Promise.resolve('up'), 'p')).resolves.toBe('up');
    } finally {
      child.kill('SIGTERM');
    }
  });
});
