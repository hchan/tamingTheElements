// Nightly fix loop, shared types. Pure move out of nightly-fix.ts (the CLI entry, which re-exports the public names); nothing here imports nightly-fix.ts.
import type { Deps, RunResult } from './nightly-e2e';

export interface FixRun extends RunResult {
  signal?: string | undefined;
  timedOut?: boolean | undefined;
}
export type Env = Readonly<Record<string, string | undefined>>;
export interface FixDeps extends Omit<Deps, 'run'> {
  run: (cmd: string, args: readonly string[], cwd: string, env: Env, timeoutMs?: number) => FixRun;
  /** Block for `ms` (the collect retry wait); injected so tests do not wait. */
  sleep: (ms: number) => void;
  /** OS-minus-Node local clock shift in minutes (default 0), see `osOffsetMin`; the hard stop and day keys read local hours. */
  localOffsetMin?: () => number;
}
export interface FixOpts {
  /** collect-and-fix: the status must have been finished by this run's collect (finishedAt >= this). */
  readonly notBefore?: string;
  /** The loop's start (default: now); the hard stop and round budgets count from here. */
  readonly startMs?: number;
  /** The caller (collect-and-fix) already holds the lock; fix releases it. */
  readonly lockHeld?: boolean;
  /** 05:00 slot: take up a sha an earlier run of tonight (02:00) left unpushed instead of calling it already handled. Spend cap and no-progress rules still apply. */
  readonly resumeNight?: boolean;
}
export interface Life {
  prepared: boolean;
  mergePrepared: boolean;
  keep: boolean;
  threw: boolean;
  branch: string;
  /** The tested commit T: the fix and merge worktrees are built on it (it need not be on origin/main). */
  tip: string;
}
export interface Ref {
  file: string;
  title: string;
}
