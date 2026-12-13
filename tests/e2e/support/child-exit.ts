import type { ChildProcess } from 'node:child_process';

/**
 * Resolves with `ready` when it settles first; rejects as soon as `child` exits (code or signal named in the message),
 * so a crashed `vite preview` fails at once instead of timing out or another server answering. No Playwright import,
 * so tests/repo can exercise it without a build.
 */
export async function raceChildExit<T>(child: ChildProcess, ready: Promise<T>, what: string): Promise<T> {
  let onExit: ((code: number | null, signal: NodeJS.Signals | null) => void) | undefined;
  const exited = new Promise<never>((_, reject) => {
    onExit = (code, signal) => {
      reject(new Error(`${what} exited early (code ${String(code)}, signal ${String(signal)})`));
    };
    if (child.exitCode !== null || child.signalCode !== null) onExit(child.exitCode, child.signalCode);
    else child.once('exit', onExit);
  });
  // No catch needed: Promise.race below subscribes to `exited` in the same tick, so a losing rejection is never unhandled.
  try {
    return await Promise.race([ready, exited]);
  } finally {
    if (onExit) child.off('exit', onExit);
  }
}
