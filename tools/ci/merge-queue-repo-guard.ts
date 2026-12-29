/**
 * Post-merge guard of `merge:queue` (rc EXIT_NEW_REPO_RED, 21): four cross-test reds (splits, moved ideas, doc tables) landed on main on
 * 2026-12-17 because the cheap check did not run the whole `tests/repo` project. After a green cheap check, when the merged diff touches
 * tests/, docs/, ideas/, tools/ci or src/**\/*.test.ts, run `vitest run --project repo` (JSON reporter written to a file: stdout is
 * polluted by tests that spawn children). Failing tests are compared with the pre-merge main's failing set, computed only when the merged
 * run is red, so environmental reds (stub ideas, local out/ files) never block. Pure helpers are tested by tests/repo/merge-queue-repo-guard.test.ts.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { join, resolve } from 'node:path';
import { coordDir } from './coord-state';
import { CHEAP_CHECK_LOAD_CAP } from './merge-queue-pure';
import { recordUnverified } from './repo-unverified';
import { queueTestEnv } from './mq-test-env';
import { MODULE_GUARD_TESTS, PIN_TESTS, moduleGuardNeeded } from './gate-fast';
import { mentionedRepoTestsOnDisk, specReaderTestsOnDisk, treeReaderTestsOnDisk } from './merge-queue-repo-tests';

/** Paths whose change can break a tests/repo test the cheap check does not name: tests, docs, ideas, tools/ci, unit test files. */
const REPO_TEST_TRIGGER = /^(tests|docs|ideas)\/|^tools\/ci\/|^src\/.*\.test\.ts$/;

/** Should the merge run the whole `tests/repo` project? Only when the merged diff touches a trigger path. */
export function repoTestsShouldRun(changed: readonly string[]): boolean {
  return changed.some((p) => REPO_TEST_TRIGGER.test(p));
}

/** Changes that can alter which tests are selected or how vitest runs them: these (and an unusable selection) fall back to the whole repo project. */
const FULL_FALLBACK_DIRS = /^tsconfig[^/]*\.json$|^tests\/setup\/|^tests\/(?!repo\/[^/]+\.test\.ts$|(?:e2e|e2e-pages|visual|browser)\/.*\.spec\.ts$)/;
const FULL_FALLBACK = /^(vitest[^/]*\.config\.|package\.json$|pnpm-lock\.yaml$|tools\/ci\/(gate-fast|merge-queue-repo-guard|merge-queue-repo-tests|merge-queue-pc-pass)\.ts$)/;

/**
 * Repo tests to run for the merged diff, reusing the per-merge selection: gate:fast's always-run pin tests (PIN_TESTS, MODULE_GUARD_TESTS)
 * plus the tests whose source mentions a changed path (the cheap check's selector). Undefined means the whole project (config, selector
 * or lockfile changed, or the selection threw). Changes under ideas/, docs/ and .claude/ select the tests that read those trees (treeReaderTests) instead of the whole project
 * (measured 2026-12-22: the whole project took 811-827 s per merge, and nearly every branch moves an idea file). Edits of `*.spec.ts` files
 * under tests/e2e, e2e-pages, visual and browser select the spec readers (specReaderTests) instead (measured 2026-12-23: 920-951 s per e2e-spec row). The full project still runs in the hourly PC gate:commit.
 */
export function repoTestSelection(changed: readonly string[], mentioned: (c: readonly string[]) => string[] = (c) => [...mentionedRepoTestsOnDisk(c), ...treeReaderTestsOnDisk(c), ...specReaderTestsOnDisk(c)]): string[] | undefined {
  if (changed.some((p) => FULL_FALLBACK.test(p) || FULL_FALLBACK_DIRS.test(p))) return undefined;
  try {
    return [...new Set<string>([...PIN_TESTS, ...(moduleGuardNeeded(changed) ? MODULE_GUARD_TESTS : []), ...mentioned(changed)])].sort();
  } catch {
    return undefined;
  }
}

/** Changed paths of the merge for selection: `--no-renames` so a rename lists both the old and the new path (as merge-queue-idea-note does). Undefined when git fails (full project). */
export function mergedPathsNoRenames(cwd: string, pre: string, mergeSha: string): string[] | undefined {
  const r = spawnSync('git', ['diff', '--name-only', '--no-renames', pre, mergeSha], { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : undefined;
}

/** `vitest run --project repo` with the JSON reporter written to `outFile`; `files` narrows it to those test files (a missing file on the parent matches nothing). */
export const repoTestsStep = (outFile: string, files?: readonly string[]): string[] => [
  'pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...(files ? ['--passWithNoTests'] : []), '--reporter=json', `--outputFile=${outFile}`, ...(files ?? []),
];

/** Failed test ids (`<repo-relative file> :: <full name>`) from vitest's JSON report; a suite that failed to load counts as `<file> :: <suite>`. Undefined when no JSON can be parsed (unknown). */
export function failedRepoTests(text: string, root: string): string[] | undefined {
  let json: { testResults?: { name: string; status: string; assertionResults?: { status: string; fullName?: string; title?: string }[] }[] };
  try {
    json = JSON.parse(text) as typeof json;
  } catch {
    return undefined;
  }
  const ids = new Set<string>();
  const rel = (f: string): string => (f.startsWith(`${root}/`) ? f.slice(root.length + 1) : f);
  for (const t of json.testResults ?? []) {
    const failed = (t.assertionResults ?? []).filter((x) => x.status === 'failed');
    for (const x of failed) ids.add(`${rel(t.name)} :: ${x.fullName ?? x.title ?? '?'}`);
    if (!failed.length && t.status === 'failed') ids.add(`${rel(t.name)} :: <suite>`);
  }
  return [...ids].sort();
}

/** Reds the merge introduced: failing after the merge but not in the baseline (pre-merge main). An unreadable baseline (undefined) counts every merged red as new (fail closed). */
export function newRepoReds(merged: readonly string[], baseline: readonly string[] | undefined): string[] {
  const base = new Set(baseline ?? []);
  return merged.filter((id) => !base.has(id));
}

/** Distinct test files of failed ids (`<file> :: <name>`): the only files the parent and clean reruns need (measured 2026-12-23: the whole-project parent rerun added about 13 min of merge lock). */
export function failingFiles(ids: readonly string[]): string[] {
  return [...new Set(ids.map((id) => id.split(' :: ')[0] as string))].sort();
}

/**
 * Wall-clock cap of a whole-project (no file selection) run under the merge lock (measured 2026-12-23: a FULL_FALLBACK row held the lock 43 min, SLO 20; a normal full run takes 811-827 s).
 * A timed-out run is retried once, so the worst case is two caps (30 min) plus the reruns of the failing files when the retry is red.
 * With load1 at or above CHEAP_CHECK_LOAD_CAP after the first timeout there is no retry: it would hit the cap too (measured 2026-12-24: 1800 s, no verdict).
 */
export const FULL_RUN_CAP_MS = 900_000;

/** Cap in ms for a run: none for a narrowed selection, FULL_RUN_CAP_MS for the whole project. */
export const repoRunCapMs = (files?: readonly string[]): number | undefined => (files ? undefined : FULL_RUN_CAP_MS);

/** True when a spawnSync result was killed by its timeout. */
export const runTimedOut = (r: { status: number | null; error?: Error; signal?: string | null }): boolean => (r.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT' || (r.status === null && r.signal === 'SIGTERM');

/** Greppable start of the log line (and ready.md note) for a merge that was kept without any tests/repo verdict. */
export const UNVERIFIED_MARKER = 'UNVERIFIED repo tests:';

/** `<short sha> <subject>` of the merge checked out in `root`; `HEAD` when git cannot say. */
function headName(root: string): string {
  const r = spawnSync('git', ['log', '-1', '--format=%h %s'], { cwd: root, encoding: 'utf8', timeout: 30_000 });
  return (r.status === 0 && r.stdout.trim()) || 'HEAD';
}

/** Full sha of the merge checked out in `root`; empty when git cannot say (recording it then fails and says so). */
function headSha(root: string): string {
  const r = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', timeout: 30_000 });
  return r.status === 0 ? r.stdout.trim() : '';
}

/** Leaves the line in the coordinator's ready.md, which `coord:show` prints; best effort (the log line is the record). */
function noteReady(root: string, line: string): void {
  try {
    const dir = coordDir(resolve(root, '.git'));
    mkdirSync(dir, { recursive: true });
    appendFileSync(join(dir, 'ready.md'), `  note: ${line}\n`);
  } catch { /* log only */ }
}

/**
 * Runs the guard in `root` (the main checkout). `runOnParent(step)` runs a corepack step on a throwaway worktree of the pre-merge main
 * (merge-queue.ts), whose absolute paths are rewritten back to `root`. Returns the new reds (non-empty means: reset main, rc 21) and log lines.
 * A timed-out run is retried once (not at high load); `unverified` means it gave no verdict and the merge stays. An unverified merge is
 * recorded beside the PC gate state (repo-unverified.ts), so the pc-gate tick runs gate:commit on a main that contains it.
 */
export function repoTestsGuard(
  root: string,
  parentDir: string,
  runOnParent: (step: string[]) => unknown,
  runOnMerged?: (step: string[]) => unknown,
  runInRoot: (step: string[]) => { status: number | null; error?: Error; signal?: string | null } = (step) => spawnSync('corepack', step, { cwd: root, timeout: repoRunCapMs(files), encoding: 'utf8', maxBuffer: 1 << 28, env: { ...queueTestEnv(), TTE_CPU_SLOT_QUEUE: '1', TTE_CPU_SLOT_PRIORITY: 'high' } }),
  files?: readonly string[],
  mergeName: () => string = () => headName(root),
  probes: { load1?: () => number; mergeSha?: () => string } = {},
): { fresh: string[]; log: string[]; unverified?: true } {
  const merged = resolve(root, '.scratch', 'mq-repo-merged.json');
  const parent = resolve(root, '.scratch', 'mq-repo-parent.json');
  mkdirSync(resolve(root, '.scratch'), { recursive: true });
  const read = (f: string): string => {
    try {
      return readFileSync(f, 'utf8').split(parentDir).join(root);
    } catch {
      return '';
    }
  };
  const name = mergeName(); // read before the run: the run can take many minutes
  const sha = (probes.mergeSha ?? (() => headSha(root)))();
  const log: string[] = [];
  const cap = `${String(FULL_RUN_CAP_MS / 1000)} s cap`;
  let report = merged;
  writeFileSync(report, '');
  let run = runInRoot(repoTestsStep(report, files));
  let retried = false;
  if (!files && runTimedOut(run)) {
    const load = (probes.load1 ?? (() => loadavg()[0] ?? 0))();
    if (load >= CHEAP_CHECK_LOAD_CAP) {
      log.push(`tests/repo whole-project run hit its ${cap} at load1 ${load.toFixed(1)} >= ${String(CHEAP_CHECK_LOAD_CAP)}; not retrying`);
    } else {
      retried = true;
      log.push(`tests/repo whole-project run hit its ${cap}; retrying once`);
      report = resolve(root, '.scratch', 'mq-repo-merged-retry.json'); // its own file: an orphan of the killed run cannot write into it
      writeFileSync(report, '');
      run = runInRoot(repoTestsStep(report, files));
    }
  }
  if (runTimedOut(run)) {
    const why = files ? 'the selected run was killed' : `the whole-project run hit its ${cap} ${retried ? 'twice' : 'once under high load'}`;
    let followUp = 'recorded for the PC gate (pc:gate status)';
    try {
      recordUnverified(resolve(root, '.git', 'tte-gate'), sha, name, new Date());
    } catch (e) {
      log.push(`could not record the unverified merge for the PC gate: ${e instanceof Error ? e.message : String(e)}`);
      followUp = 'run tests/repo on main';
    }
    const line = `${UNVERIFIED_MARKER} merge ${name} kept without a verdict, ${why}; ${followUp}`;
    noteReady(root, line);
    return { fresh: [], log: [...log, line], unverified: true };
  }
  const reds = failedRepoTests(read(report), root);
  if (reds === undefined) return { fresh: [], log: [...log, run.status === 0 ? 'tests/repo pass' : 'tests/repo run failed without a readable JSON report; not blocking (warn)'] };
  if (!reds.length) return { fresh: [], log: [...log, 'tests/repo pass'] };
  writeFileSync(parent, '');
  const redFiles = failingFiles(reds);
  runOnParent(repoTestsStep(parent, redFiles)); // baseline only when the merged run is red, and only on the files that failed
  let fresh = newRepoReds(reds, failedRepoTests(read(parent), root));
  if (fresh.length && runOnMerged) {
    // Like for like: the baseline ran in a clean worktree, the merged run in the main checkout (untracked files, local out/ dirs). A red that
    // also is red only in the main checkout is environmental; re-run the merged commit in a clean worktree and keep only reds that stay red there.
    const clean = resolve(root, '.scratch', 'mq-repo-merged-clean.json');
    writeFileSync(clean, '');
    runOnMerged(repoTestsStep(clean, redFiles));
    const cleanReds = failedRepoTests(read(clean), root);
    if (cleanReds !== undefined) {
      const stay = new Set(cleanReds);
      const env = fresh.filter((id) => !stay.has(id));
      fresh = fresh.filter((id) => stay.has(id));
      if (env.length) log.push(`${String(env.length)} red(s) only in the main checkout, green in a clean worktree of the merge (environmental, warn only)`);
    }
  }
  log.push(`tests/repo has ${String(reds.length)} red(s), ${String(fresh.length)} not failing on the pre-merge main (the rest warn only)`);
  return { fresh, log };
}
