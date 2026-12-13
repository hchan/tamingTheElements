import { spawn } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { raceChildExit } from '../e2e/support/child-exit';

describe('e2e preview server helper: fail fast on early exit', () => {
  it('rejects naming the exit code when the child exits at once', async () => {
    const child = spawn(process.execPath, ['-e', 'process.exit(7)'], { stdio: 'ignore' });
    const never = new Promise<void>(() => undefined);
    await expect(raceChildExit(child, never, 'vite preview')).rejects.toThrow(/vite preview exited early \(code 7/);
  });

  it('rejects for a child that already exited before the race starts', async () => {
    const child = spawn(process.execPath, ['-e', 'process.exit(3)'], { stdio: 'ignore' });
    await new Promise((r) => child.once('exit', r));
    await expect(raceChildExit(child, new Promise<void>(() => undefined), 'p')).rejects.toThrow(/code 3/);
  });

  it('resolves with the ready value while the child lives', async () => {
    const child = spawn(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { stdio: 'ignore' });
    try {
      await expect(raceChildExit(child, Promise.resolve('up'), 'p')).resolves.toBe('up');
    } finally {
      child.kill('SIGTERM');
    }
  });
});
