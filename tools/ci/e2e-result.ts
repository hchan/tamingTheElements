import type { Verdict } from './result';

/** Typed e2e router result (pure: no fs, no Date). Codes follow tools/ci/e2e-route.ts and docs/TESTING.md. */
export const RUN_SHA_MISMATCH = 99;
/** Exit set by the vitest teardown-hang watchdog (tools/ci/pc-job.ts, vitest-hang-detect.ts HANG_EXIT): its own verdict name, neither a test failure nor infra-lost. */
export const TEARDOWN_HANG_EXIT = 125;
export const VITEST_TEARDOWN_HANG = 'vitest teardown hang';

export interface E2eExit {
  name: string;
  verdict: Verdict;
  builderNext: string;
  coordNext: string;
}

const STOP = 'stop and report the exit code and the `e2e ran on:` line; do not retry or use the Mac';

export const E2E_EXITS: Readonly<Record<number, E2eExit>> = {
  0: { name: 'pass', verdict: 'ok', builderNext: 'copy the `e2e ran on:` line into the report', coordNext: 'none' },
  1: { name: 'tests-failed', verdict: 'red', builderNext: 'rerun the same spec on main in the same router job, then report', coordNext: 'fix or record as known red' },
  2: { name: 'usage', verdict: 'usage', builderNext: 'fix the router arguments', coordNext: 'none' },
  3: { name: 'upload-fetch-failed', verdict: 'infra-lost', builderNext: STOP, coordNext: 'check the PC job server, rerun once' },
  89: { name: 'no-runner', verdict: 'not-run', builderNext: STOP, coordNext: 'wait for the PC; never fall back to the Mac' },
  92: { name: 'bundle-verify', verdict: 'infra-lost', builderNext: STOP, coordNext: 'check the build output and the PC clone' },
  93: { name: 'job-lost', verdict: 'infra-lost', builderNext: STOP, coordNext: 'treat the run as lost; resubmit once the PC is idle' },
  94: { name: 'pc-unreachable', verdict: 'not-run', builderNext: STOP, coordNext: 'run pnpm pc:probe, wake the PC, start no e2e briefs while down' },
  95: { name: 'pc-busy', verdict: 'not-run', builderNext: STOP, coordNext: 'wait for the other job; never kill it' },
  96: { name: 'frames-stall', verdict: 'not-run', builderNext: STOP, coordNext: 'check PC health, rerun once alone' },
  97: { name: 'pc-needs-setup', verdict: 'not-run', builderNext: STOP, coordNext: 'run pnpm gpu:setup and check git config tte.remote' },
  98: { name: 'line-filter-rejected', verdict: 'usage', builderNext: 'pass the whole spec file and filter with --grep, or drop the unknown flag (pnpm e2e --help)', coordNext: 'none' },
  [RUN_SHA_MISMATCH]: { name: 'run-sha-mismatch', verdict: 'not-run', builderNext: STOP, coordNext: 'the run tested another sha than HEAD; rerun on the right sha' },
  124: { name: 'hard-timeout', verdict: 'infra-lost', builderNext: STOP, coordNext: 'report the timeout; rerun once alone' },
  [TEARDOWN_HANG_EXIT]: { name: VITEST_TEARDOWN_HANG, verdict: 'not-run', builderNext: STOP, coordNext: 'a vitest worker hung after its tests ended and the watchdog killed it: not a test failure; rerun once, then file the hanging file' },
  130: { name: 'cancelled', verdict: 'not-run', builderNext: STOP, coordNext: 'resubmit if the cancel was not intended' },
  255: { name: 'ssh-gave-up', verdict: 'infra-lost', builderNext: STOP, coordNext: 'run pnpm pc:probe; check the ssh alias' },
};

export type E2eMachine = 'pc' | 'mac';

export interface E2eResult {
  code: number;
  verdict: Verdict;
  runSha: string;
  headSha: string;
  machine: E2eMachine;
  lane: string;
  /** file:line of each failing test */
  failing: string[];
  flaky: boolean;
  knownRed: boolean;
  next: string;
}

const UNKNOWN: E2eExit = {
  name: 'unknown',
  verdict: 'infra-lost',
  builderNext: STOP,
  coordNext: 'unrecognised exit code; read the router log',
};

export const classify = (code: number): E2eExit => E2E_EXITS[code] ?? UNKNOWN;

/** A result whose run sha differs from head is a run-sha-mismatch (not-run), whatever the exit code said. */
export const e2eResult = (
  code: number,
  f: Pick<E2eResult, 'runSha' | 'headSha' | 'machine' | 'lane'> & Partial<Pick<E2eResult, 'failing' | 'flaky' | 'knownRed'>>,
): E2eResult => {
  const exit = f.runSha === f.headSha ? classify(code) : classify(RUN_SHA_MISMATCH);
  return {
    code,
    verdict: exit.verdict,
    runSha: f.runSha,
    headSha: f.headSha,
    machine: f.machine,
    lane: f.lane,
    failing: f.failing ?? [],
    flaky: f.flaky ?? false,
    knownRed: f.knownRed ?? false,
    next: exit.builderNext,
  };
};
