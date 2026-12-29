/**
 * Merge-queue add helper: `pnpm exec tsx tools/ci/mq-add.ts <branch> "<subject>" [--slug <slug>] [--files a,b] [--fix] [--keep-worktree]`.
 * Prints `queued <branch>`, runs `pnpm merge:queue`, prints `rc <n>`, and on rc 0 releases the pool claim
 * (`pnpm pool:check --release <slug>`; slug defaults to the branch without a `worktree-` prefix). Paths under
 * `.scratch/` (in `--files` or in the branch diff) are refused with rc 68 before anything is queued; a branch with 0 commits ahead of main is refused with rc 69 (after printing the runner's skip line `mq: skip <branch> ...`); a main checkout not on main is refused with rc 65 (distinct from the merge:queue table in tools/ci/mq-rc.ts);
 * A 0-ahead refusal also writes `<MQ_STATUS_DIR or ~/claudetmp/mq-status>/<branch>.status` (`merged` when a merge commit on main has the branch tip as parent, else `empty`, with branch and main shas; tools/ci/mq-status-pure.ts).
 * `--wait [--wait-min <n>]` (default 15 min) instead hands the branch to the serial runner queue (`~/claudetmp/mq.queue`) and blocks until its `mq: <branch> rc=<n>` line appears in `~/claudetmp/mq-runner.log`, printing that line and exiting with the runner rc (124 on timeout, the branch stays queued); default stays non-blocking per the sh helper.
 * The result is printed with its meaning (0 merged, 4 conflict, 8 behind main, runner table in mq-rc.ts; mq-add's own refusals are 64-72, constants MQ_ADD_*; rc 8 also prints the fork distance and the merge-main fix): after the direct synchronous merge:queue step from its own exit code (no log wait), and for `--wait` from the runner line `mq: <branch> rc=N`.
 * The slug (WP id) is derived from the single `ideas/done/<slug>.md` the branch closes (else the branch name); an explicit `--slug` naming a different closed idea is refused with rc 73 (`--allow-dup` overrides; tools/ci/mq-wp-id-pure.ts).
 * A slug already merged to main (`ideas/done/<slug>.md` on main) is refused with rc 72, and a branch whose `tests/` files overlap another queued branch is refused with rc 72 too; `--allow-dup` overrides both.
 * eslint runs on the changed lintable files and a non-zero exit refuses with rc 70; after `queued` it prints the diff stat and the runner queue length; a branch whose changed files are all byte-identical on main is refused with rc 66; a diff touching only ideas/done/ files (notes on closed ideas) is refused with rc 71 unless `--allow-note-only`.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { mqDir } from './mq-dir';
import { worktreeOf } from './mq-rebuild';
import { join, resolve } from 'node:path';
import { ideasCheck } from './mq-ideas-check-pure';
import { EXIT_STALE_FORK, MAX_FORK_BEHIND, forkBehind, isFrozen } from './merge-queue-pure';
import { EXIT_FORK_TOO_FAR, forkPrecheck } from './mq-add-fork-pure';
import { MQ_ADD_DUPLICATE, MQ_ADD_HEAD_NOT_MAIN, MQ_ADD_IDENTICAL, MQ_ADD_LINT, MQ_ADD_NOTE_ONLY, MQ_ADD_NO_COMMITS, MQ_ADD_SCRATCH, MQ_ADD_SLUG_MISMATCH, MQ_ADD_USAGE } from './mq-rc';
import { deriveWpId } from './mq-wp-id-pure';
import { statusFileName, statusText, zeroAheadStatus, type ZeroAheadFacts } from './mq-status-pure';
import { queueLine, skipLine, upgradeToFix } from './mq-runner-pure';
import { queueTestEnv } from './mq-test-env';
import { DEFAULT_WAIT_MIN, EXIT_WAIT_TIMEOUT, RUNNER_LOG, rcMeaning, rcReport, waitForResult } from './mq-wait-pure';
import { blockingSleep } from '../sleep';

export const EXIT_SCRATCH = MQ_ADD_SCRATCH;
export const EXIT_USAGE = MQ_ADD_USAGE;
export const EXIT_NO_COMMITS = MQ_ADD_NO_COMMITS;
export const EXIT_LINT = MQ_ADD_LINT;
export const EXIT_NOTE_ONLY = MQ_ADD_NOTE_ONLY;
export const EXIT_DUPLICATE = MQ_ADD_DUPLICATE;
/** `--slug` names a different idea than the one the branch closes. */
export const EXIT_SLUG_MISMATCH = MQ_ADD_SLUG_MISMATCH;
/** Main checkout is not on main; distinct from the merge:queue table in tools/ci/mq-rc.ts and the runner log rcs. */
export const EXIT_HEAD_NOT_MAIN = MQ_ADD_HEAD_NOT_MAIN;
/** Every changed file is already byte-identical on main. */
export const EXIT_IDENTICAL = MQ_ADD_IDENTICAL;

export interface MqAddArgs { branch: string; subject: string; slug: string; files: string[]; passthrough: string[]; allowNoteOnly: boolean; wait: boolean; waitMin: number; allowDup: boolean; slugExplicit: boolean }

/** Upper bound for `--wait-min` (4 h); the value must be plain decimal digits, 1..MAX_WAIT_MIN. */
export const MAX_WAIT_MIN = 240;

export function parseMqArgs(argv: readonly string[]): MqAddArgs | undefined {
  const pos: string[] = [];
  const passthrough: string[] = [];
  let slug = '';
  let files: string[] = [];
  let allowNoteOnly = false;
  let wait = false;
  let allowDup = false;
  let waitMin = DEFAULT_WAIT_MIN;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    if (a === '--slug') slug = argv[++i] ?? '';
    else if (a === '--files') files = (argv[++i] ?? '').split(',').map((f) => f.trim()).filter(Boolean);
    else if (a === '--allow-note-only') allowNoteOnly = true;
    else if (a === '--allow-dup') allowDup = true;
    else if (a === '--wait') wait = true;
    else if (a === '--wait-min') {
      const v = argv[++i] ?? '';
      if (!/^[0-9]{1,3}$/.test(v) || Number(v) < 1 || Number(v) > MAX_WAIT_MIN) return undefined;
      waitMin = Number(v);
    }
    else if (a === '--fix' || a === '--cleanup' || a === '--keep-worktree' || a === '--allow-stale') passthrough.push(a);
    else pos.push(a);
  }
  if (pos.length !== 2) return undefined;
  const branch = pos[0] as string;
  return { branch, subject: pos[1] as string, slug: slug || branch.replace(/^worktree-/, ''), files, passthrough, allowNoteOnly, wait, waitMin, allowDup, slugExplicit: slug !== '' };
}

export const scratchPaths = (files: readonly string[]): string[] => files.filter((f) => /(^|\/)\.scratch(\/|$)/.test(f.replace(/^\.\//, '')));

export const lintable = (files: readonly string[]): string[] => files.filter((f) => /\.(ts|tsx|js|mjs|cjs)$/.test(f));

/** True when every changed file is under ideas/done/ (a note on an already-closed idea). */
export const noteOnlyDone = (files: readonly string[]): boolean => files.length > 0 && files.every((f) => f.startsWith('ideas/done/'));

/** Test files (under tests/) touched by both lists. */
export const overlappingTests = (mine: readonly string[], other: readonly string[]): string[] =>
  mine.filter((f) => f.startsWith('tests/') && other.includes(f));

export interface MqDeps {
  /** True when the slug's idea already sits in ideas/done/ on main (already merged). */
  slugMerged?: (slug: string) => boolean;
  /** Other branches waiting in the queue with their changed files. */
  queuedOthers?: (branch: string) => { branch: string; files: string[] }[];
  /** Runs eslint on the branch's copy of the given files and returns its exit code (errors printed). */
  lint: (files: string[], branch: string) => number;
  /** Runs `pnpm <args>` and returns its exit code. */
  pnpm: (args: string[]) => number;
  /** Files changed by the branch against main. */
  diff: (branch: string) => string[];
  /** Commits the branch has ahead of main (`git rev-list --count main..<branch>`); 0 when missing. */
  ahead: (branch: string) => number;
  /** Branch checked out in the main checkout (`git branch --show-current`); undefined skips the guard. */
  head?: () => string;
  /** `git diff --stat main...<branch>` text; undefined skips the scope print. */
  stat?: (branch: string) => string;
  /** Branches waiting in the serial runner queue; undefined skips the print. */
  queueLength?: () => number;
  /** True when every given changed file is byte-identical on main; undefined skips the guard. */
  identicalOnMain?: (branch: string, files: string[]) => boolean;
  /** Runs the given ideas test files for an idea-only branch, in the branch's worktree; returns the exit code. */
  ideasCheck?: (tests: string[], branch: string) => number;
  /** First-parent commits main is ahead of the branch's fork point; undefined skips the rc 8 reason line. */
  behind?: (branch: string) => number;
  /** Shas and merged-ness for a 0-ahead branch; undefined skips the status file. */
  zeroAheadFacts?: (branch: string) => ZeroAheadFacts;
  /** Persists the status text for a branch (file under MQ_STATUS_DIR); undefined skips. */
  writeStatus?: (branch: string, text: string) => void;
  log: (line: string) => void;
  /** Stderr warning line; undefined falls back to `log`. */
  warn?: (line: string) => void;
  /** True while the PC gate freeze is on (isFrozen of the git common dir); undefined skips the warning. */
  frozen?: () => boolean;
  /** Queues the branch for the serial runner and blocks until its result; undefined on timeout (--wait only). */
  enqueueAndWait?: (branch: string, subject: string, timeoutMs: number, fix?: boolean) => { rc: number; line: string } | undefined;
}

export function mqAdd(a: MqAddArgs, d: MqDeps): number {
  const head = d.head?.();
  if (head !== undefined && head !== 'main') {
    d.log(`refused ${a.branch}: main checkout is on '${head || 'detached HEAD'}', not main`);
    return EXIT_HEAD_NOT_MAIN;
  }
  if (d.ahead(a.branch) === 0) {
    d.log(skipLine(a.branch));
    const facts = d.zeroAheadFacts?.(a.branch);
    if (facts) {
      try { d.writeStatus?.(a.branch, statusText(zeroAheadStatus(a.branch, facts))); } catch (e) {
        d.log(`mq-add: could not write status file for ${a.branch}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }
    d.log(`refused ${a.branch}: 0 commits ahead of main, commit first`);
    return EXIT_NO_COMMITS;
  }
  const stale = forkPrecheck(a.branch, d.behind?.(a.branch) ?? 0, a.passthrough.includes('--allow-stale'));
  if (stale) {
    d.log(stale);
    return EXIT_FORK_TOO_FAR;
  }
  const bad = scratchPaths([...a.files, ...d.diff(a.branch)]);
  if (bad.length) {
    d.log(`refused ${a.branch}: .scratch/ paths must not be merged: ${bad.join(', ')}`);
    return EXIT_SCRATCH;
  }
  const changed = d.diff(a.branch);
  if (noteOnlyDone(changed) && !a.allowNoteOnly) {
    d.log(`refused ${a.branch}: only touches closed ideas (${changed.join(', ')}); pass --allow-note-only to override`);
    return EXIT_NOTE_ONLY;
  }
  const wp = deriveWpId(a.slugExplicit ? a.slug : undefined, a.slug, changed);
  if ('mismatch' in wp && !a.allowDup) {
    d.log(`refused ${a.branch}: ${wp.mismatch}`);
    return EXIT_SLUG_MISMATCH;
  }
  const slug = 'slug' in wp ? wp.slug : a.slug;
  const irc = ideasCheck(a.branch, changed, d.ideasCheck && ((t) => d.ideasCheck?.(t, a.branch) ?? 0), d.log);
  if (irc !== 0) return irc;
  if (!a.allowDup) {
    if (d.slugMerged?.(slug)) {
      d.log(`refused ${a.branch}: slug ${slug} is already merged (ideas/done/${slug}.md on main); pass --allow-dup to override`);
      return EXIT_DUPLICATE;
    }
    for (const o of d.queuedOthers?.(a.branch) ?? []) {
      const both = overlappingTests(changed, o.files);
      if (both.length) {
        d.log(`refused ${a.branch}: test files overlap queued ${o.branch}: ${both.join(', ')}; pass --allow-dup to override`);
        return EXIT_DUPLICATE;
      }
    }
  }
  if (changed.length && d.identicalOnMain?.(a.branch, changed)) {
    d.log(`refused ${a.branch}: every changed file is already identical on main (${changed.join(', ')})`);
    return EXIT_IDENTICAL;
  }
  const toLint = lintable(changed);
  if (toLint.length) {
    const lrc = d.lint(toLint, a.branch);
    if (lrc !== 0) {
      d.log(`refused ${a.branch}: eslint failed (rc ${String(lrc)}) on changed files`);
      return EXIT_LINT;
    }
  }
  if (!a.passthrough.includes('--fix') && d.frozen?.()) {
    (d.warn ?? d.log)(`warning: PC gate freeze is on; the runner refuses non-\`--fix\` rows under a freeze. Re-run with \`--fix\` if ${a.branch} is a red fix.`);
  }
  d.log(`queued ${a.branch}`);
  const stat = d.stat?.(a.branch);
  if (stat) d.log(stat.trimEnd());
  const qlen = d.queueLength?.();
  if (qlen !== undefined) d.log(`queue length ${String(qlen)}`);
  let rc: number;
  if (a.wait && d.enqueueAndWait) {
    const r = d.enqueueAndWait(a.branch, a.subject, a.waitMin * 60000, a.passthrough.includes('--fix'));
    if (!r) {
      d.log(`timeout waiting ${String(a.waitMin)} min for ${a.branch}; still queued`);
      return EXIT_WAIT_TIMEOUT;
    }
    d.log(r.line);
    d.log(rcReport(a.branch, r));
    rc = r.rc;
  } else {
    // Direct synchronous merge: the exit code is the result, no runner-log wait.
    rc = d.pnpm(['merge:queue', a.branch, a.subject, ...a.passthrough]);
    d.log(`rc ${String(rc)}`);
    d.log(`merge:queue rc=${String(rc)} (${rcMeaning(rc)})`);
  }
  if (rc === EXIT_STALE_FORK) {
    const n = d.behind?.(a.branch);
    const dist = n === undefined ? 'fork distance unknown' : `fork distance ${String(n)} > limit ${String(MAX_FORK_BEHIND)}`;
    d.log(`rc 8 reason: ${a.branch} forked too far behind main (${dist}); fix: merge main into the branch (git merge main in its worktree, or base:check --fix if it has no commits), then re-run mq-add; --allow-stale overrides`);
  }
  if (rc === 0) {
    const r = d.pnpm(['pool:check', '--release', slug]);
    d.log(`released claim ${slug} (rc ${String(r)})`);
  }
  return rc;
}

/** Shas and merged-ness for a 0-ahead branch: merged when a merge commit on main has the tip as a parent, or when the tip is a strict ancestor of main (fast-forward) when the branch reflog shows it ever got a commit; a stale never-committed branch is not merged (reads empty). */
export function gitZeroAheadFacts(b: string, cwd: string = process.cwd()): ZeroAheadFacts {
  const git = (args: string[]): { status: number | null; stdout: string } => spawnSync('git', args, { encoding: 'utf8', cwd });
  const rev = (r: string): string => git(['rev-parse', r]).stdout.trim();
  const branchSha = rev(b);
  const mainSha = rev('main');
  if (branchSha === '') return { branchSha, mainSha, mergedIntoMain: false };
  const parents = git(['rev-list', '--merges', '--parents', 'main']).stdout.split('\n');
  const viaMerge = parents.some((l) => l.split(' ').slice(2).includes(branchSha));
  // A strict ancestor is a fast-forward merge only if the branch ever got a commit; a never-committed stale branch has a reflog
  // with no `commit*` entry and reads empty. An unreadable or expired reflog keeps the old answer (merged).
  const reflog = git(['reflog', 'show', '--format=%gs', `refs/heads/${b}`]).stdout.split('\n').filter(Boolean);
  const neverCommitted = reflog.length > 0 && !reflog.some((s) => s.startsWith('commit'));
  const fastForward = branchSha !== mainSha && !neverCommitted && git(['merge-base', '--is-ancestor', branchSha, 'main']).status === 0;
  return { branchSha, mainSha, mergedIntoMain: viaMerge || fastForward };
}

export function writeStatusFile(b: string, text: string, dir: string = process.env.MQ_STATUS_DIR ?? join(mqDir(), 'mq-status')): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, statusFileName(b)), text);
}

export const branchWorktree = (branch: string): string | undefined =>
  worktreeOf(spawnSync('git', ['worktree', 'list', '--porcelain'], { encoding: 'utf8' }).stdout, branch);

export interface LintIo {
  worktree: (branch: string) => string | undefined;
  /** Runs eslint with the given extra args in cwd (undefined = process.cwd()) and optional stdin text. */
  eslint: (args: string[], cwd: string | undefined, input?: string) => number;
  show: (branch: string, file: string) => string;
}

/** Lints the branch's content, never main's copy: in the branch's worktree when it exists, else via `git show` on stdin. */
export function lintBranchFiles(files: string[], branch: string, io: LintIo): number {
  const wt = io.worktree(branch);
  if (wt) return io.eslint(['--no-warn-ignored', ...files], wt);
  let rc = 0;
  for (const f of files) {
    if (io.eslint(['--no-warn-ignored', '--stdin', '--stdin-filename', f], undefined, io.show(branch, f)) !== 0) rc = 1;
  }
  return rc;
}

const realLintIo: LintIo = {
  worktree: branchWorktree,
  eslint: (args, cwd, input) => spawnSync('corepack', ['pnpm', 'exec', 'eslint', ...args], { cwd, input, stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'] }).status ?? 1,
  show: (b, f) => spawnSync('git', ['show', `${b}:${f}`], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout,
};

const real: MqDeps = {
  lint: (files, branch) => lintBranchFiles(files, branch, realLintIo),
  pnpm: (args) => spawnSync('corepack', ['pnpm', ...args], { stdio: 'inherit' }).status ?? 1,
  diff: (b) => spawnSync('git', ['diff', '-z', '--name-only', '--diff-filter=d', `main...${b}`], { encoding: 'utf8' }).stdout.split('\0').filter(Boolean),
  ahead: (b) => {
    const r = spawnSync('git', ['rev-list', '--count', `main..${b}`], { encoding: 'utf8' });
    return r.status === 0 ? Number(r.stdout.trim()) : 0;
  },
  behind: (b) => forkBehind(b, process.cwd(), 'main'),
  slugMerged: (slug) => spawnSync('git', ['cat-file', '-e', `main:ideas/done/${slug}.md`], { stdio: 'ignore' }).status === 0,
  queuedOthers: (branch) => {
    const q = join(mqDir(), 'mq.queue');
    if (!existsSync(q)) return [];
    return readFileSync(q, 'utf8').split('\n').map((l) => l.split('\t')[0] ?? '').filter((b) => b && b !== branch)
      .map((b) => ({ branch: b, files: real.diff(b) }));
  },
  stat: (b) => spawnSync('git', ['diff', '--stat', `main...${b}`], { encoding: 'utf8' }).stdout,
  queueLength: () => {
    const f = join(mqDir(), 'mq.queue');
    return existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter(Boolean).length : 0;
  },
  identicalOnMain: (b, files) => spawnSync('git', ['diff', '--quiet', 'main', b, '--', ...files]).status === 0,
  head: () => spawnSync('git', ['branch', '--show-current'], { encoding: 'utf8' }).stdout.trim(),
  ideasCheck: (tests, branch) => {
    const wt = branchWorktree(branch);
    if (!wt) return 0; // no checkout of the branch to test; the merge-time gate still covers it
    return spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', ...tests], { cwd: wt, stdio: 'inherit', env: queueTestEnv() }).status ?? 1;
  },
  zeroAheadFacts: (b) => gitZeroAheadFacts(b),
  writeStatus: (b, text) => { writeStatusFile(b, text); },
  log: (l) => { console.log(l); },
  warn: (l) => { console.error(l); },
  frozen: () => isFrozen(resolve(spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim())),
  enqueueAndWait: (branch, subject, timeoutMs, fix) => {
    const dir = mqDir();
    const queue = join(dir, 'mq.queue');
    const logFile = join(dir, RUNNER_LOG);
    const read = (f: string): string => (existsSync(f) ? readFileSync(f, 'utf8') : '');
    const deps = { readLog: () => read(logFile), now: () => Date.now(), sleep: blockingSleep };
    const cur = read(queue).split('\n').filter(Boolean);
    const queued = cur.some((l) => l.split('\t')[0] === branch);
    const startLen = read(logFile).length;
    const up = fix === true ? upgradeToFix(cur, branch, subject) : undefined;
    if (up) writeFileSync(queue, up.map((l) => `${l}\n`).join(''));
    if (!queued) appendFileSync(queue, queueLine(branch, subject, fix === true));
    return waitForResult(branch, timeoutMs, deps, 5000, startLen);
  },
};

if (process.argv[1]?.endsWith('mq-add.ts')) {
  const args = parseMqArgs(process.argv.slice(2));
  if (!args) {
    console.error('usage: mq-add.ts <branch> "<subject>" [--slug s] [--files a,b] [--fix] [--keep-worktree] [--allow-note-only] [--allow-dup] [--wait [--wait-min 1..240]]');
    process.exit(EXIT_USAGE);
  }
  process.exit(mqAdd(args, real));
}
