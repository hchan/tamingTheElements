// Waits of tests/repo/e2e-server.test.ts. A wait that runs out of time says which step it was, how long each step took,
// what the port answered last, what the supervisor printed last and which of its processes are alive.
import { spawnSync, type ChildProcess } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { loadavg } from 'node:os';

export interface Sup {
  child: ChildProcess;
  log: string;
  port: number;
  stderr: () => string;
  exited: () => { code: number | null; signal: NodeJS.Signals | null } | undefined;
  /** Exited and its stderr read to the end. */
  closed: () => boolean;
  /** `performance.now()` at the spawn. Every time here is monotonic: WSL's wall clock can step backwards. */
  born: number;
  /** When stderr last said something; undefined while it never has. */
  lastOutputAt: () => number | undefined;
  /** Waits on this supervisor that have ended well, with how long each took. */
  steps: string[];
}

export const logText = (s: Sup): string => (existsSync(s.log) ? readFileSync(s.log, 'utf8') : '');

const secs = (ms: number): string => `${(ms / 1000).toFixed(1)} s`;

/** What the last probe of each port got, when it did not answer well. */
const lastProbe = new Map<number, { said: string; at: number }>();

export async function answers(port: number): Promise<boolean> {
  try {
    const r = await fetch(`http://localhost:${String(port)}/`, { signal: AbortSignal.timeout(1000) });
    await r.body?.cancel();
    if (!r.ok) lastProbe.set(port, { said: `status ${String(r.status)}`, at: performance.now() });
    return r.ok;
  } catch (e: unknown) {
    const err = e as { name?: string; cause?: { code?: string } };
    lastProbe.set(port, { said: `${err.name ?? 'error'}${err.cause?.code ? ` ${err.cause.code}` : ''}`, at: performance.now() });
    return false;
  }
}

/** The processes of the supervisor's own group (it is spawned detached, so its pid is the group id). */
function groupProcesses(pgid: number | undefined): string {
  const r = spawnSync('ps', ['-axo', 'pid=,ppid=,pgid=,stat=,etime=,command='], { encoding: 'utf8', timeout: 5_000, killSignal: 'SIGKILL' });
  if (r.status !== 0) return '(ps failed)';
  const mine = r.stdout.split('\n').filter((l) => l.trim().split(/\s+/)[2] === String(pgid));
  // The node and checkout paths are long enough to push a command's arguments past the cut.
  return mine.map((l) => l.trim().replaceAll(process.execPath, 'node').replaceAll(`${process.cwd()}/`, '').slice(0, 240)).join('\n') || '(none)';
}

/** What the supervisor said and how it ended, for every failed wait. */
export function report(s: Sup): string {
  const now = performance.now();
  const x = s.exited();
  const state = x ? `exited code=${String(x.code)} signal=${String(x.signal)}` : 'still running';
  const at = s.lastOutputAt();
  const last = s.stderr().trimEnd().split('\n').at(-1) ?? '';
  const probe = lastProbe.get(s.port);
  return [
    `supervisor (port ${String(s.port)}) ${state}; ${secs(now - s.born)} since its spawn; load ${(loadavg()[0] ?? 0).toFixed(1)}`,
    `steps done: ${s.steps.join(', ') || 'none'}`,
    `last failed probe of the port: ${probe ? `${probe.said}, ${secs(now - probe.at)} ago` : 'none'}`,
    `child's last output: ${at === undefined ? 'none at all' : `${secs(now - at)} ago: ${last.slice(0, 300)}`}`,
    `--- processes of its group ---\n${groupProcesses(s.child.pid)}`,
    `--- log ---\n${logText(s)}\n--- stderr ---\n${s.stderr()}`,
  ].join('\n');
}

/** For waits that may outlast the supervisor (it has gone, vite has gone, the port refuses). */
export async function waitFor(s: Sup, cond: () => boolean | Promise<boolean>, what: string, timeoutMs = 60_000): Promise<void> {
  const started = performance.now();
  let polls = 1;
  let longestGap = 0;
  let last = started;
  while (!(await cond())) {
    if (performance.now() - started > timeoutMs) {
      // A long gap between polls means this test process was starved, not that the server said nothing.
      const message = `timed out waiting for: ${what} (waited ${secs(performance.now() - started)}, ${String(polls)} polls, longest gap between polls ${secs(longestGap)})\n${report(s)}`;
      // Printed at once: vitest shows a failure's text only at the end of the run, and a gate stopped before that loses the log.
      console.error(message);
      throw new Error(message);
    }
    await new Promise((r) => setTimeout(r, 50));
    polls++;
    longestGap = Math.max(longestGap, performance.now() - last);
    last = performance.now();
  }
  s.steps.push(`${what} ${secs(performance.now() - started)}`);
}

/** For waits that need a live supervisor: fails at once when it has exited. */
export async function waitLive(s: Sup, cond: () => boolean | Promise<boolean>, what: string): Promise<void> {
  await waitFor(
    s,
    async () => {
      if (await cond()) return true;
      if (s.closed()) throw new Error(`supervisor exited while waiting for: ${what}\n${report(s)}`);
      return false;
    },
    what,
  );
}
