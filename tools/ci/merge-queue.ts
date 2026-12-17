/**
 * `pnpm merge:queue --status <branch>` prints the serial runner's final `mq: <branch> rc=N` line with its meaning (read-only; exit = rc, 125 still queued, 1 unknown; pure `statusReport` in mq-wait-pure.ts).
 * `pnpm merge:queue --retry-held` merges branches held under a PC gate freeze (tools/ci/merge-held-pure.ts; a refused non-fix merge is recorded in <git-common-dir>/tte-gate/merge-held.json, rc 13 unchanged).
 * `pnpm merge:queue [--keep-worktree] [--fix] [--allow-stale] [--timeout <sec>] <branch> "<subject>"`: the coordinator's serial merge. Waits while a gate
 * runs on main, `git merge --no-ff`, auto-resolves only additive conflicts in docs/REPO-MAP.md and src/core/index.ts (both
 * sides appended: keep both), auto-resolves a conflict limited to tools/ci/owed-reruns.json (main's ledger, entries the branch deleted removed again; also in the stale-fork rebase), aborts on any other conflict, greps for conflict markers, JSON.parses changed tools/ci/*.json and tests/fixtures/**\/*.json (invalid: reset main, exit 10, also in no-laptop-gates mode), then runs the cheap check (typecheck, depcruise, eslint of changed files; never gate:fast when the optimistic flag is on).
 * A `merge` lock (tools/ci/merge-queue-pure.ts) refuses a second concurrent merge (exit 6). Prints a shadow `risk lane:` line. Never pushes; after a green merge removes the branch worktree by default (tracked edits keep it, untracked files go to .scratch/wt-archive/, `branch -d` only; `--keep-worktree` opts out, `--cleanup` is a no-op alias) and prints one `worktree:` line. Pure helpers are tested by tests/repo/merge-queue.test.ts.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, existsSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, loadavg } from 'node:os';
import { dirname, basename, resolve } from 'node:path';
import { releaseClaims } from './pool-check';
import { sleep } from '../sleep';
import { RUNNER_LOG, statusReport } from './mq-wait-pure';
import { alreadyMerged, busyFromLsof, cleanupPlan, dirtyMainMessage, resetRefusal, postMergeSteps, runSteps, firstErrorLines, deletedTestsMessage, doneTwinMessage, ideaNotMovedMessage, EXIT_IDEA_NOT_MOVED, EXIT_INVALID_JSON, freezeRefusal, conflictPlan, invalidJsonFiles, jsonFilesToCheck, EXIT_DELETED_TESTS, EXIT_MERGE_LOCKED, EXIT_NEW_RED, ensureForkFresh, EXIT_STALE_FORK, OWED_LEDGER, resolveLedgerConflict, flagExists, forkBehind, CONFLICT_MARKER_GREP, hasConflictMarkers, isFrozen, isIdeasOnly, lockRootFor, noLaptopGatesOn, mergeIdeaSides, resolveIdeasRebase, pcRunAfterMerge, triggerPcRun, postMergeMode, failureSignatures, preexistingVerdict, ratchetUntrackedKeep, redVerdict, riskLaneLine, slowCheckLine, tail, waitForLoad, withMergeLockAsync, mergeLockBusy } from './merge-queue-pure';
import { addHeld, heldLine, readHeld, retryHeld, writeHeld } from './merge-held-pure';
import { runRecentTests } from './merge-queue-recent';
import { ideaShipsNoteInRepo } from './merge-queue-idea-note';
import { ideaMovesFromNameStatus, repointMovedIdeaLinks } from './merge-queue-idea-links';
import { loadIdeaFiles } from './idea-move';
import { silentRevertMessage, silentRevertsInRepo } from './merge-queue-revert-guard';
import { EXIT_SILENT_REVERT, EXIT_CONFLICT, EXIT_DIRTY_MAIN, EXIT_DONE_TWIN, EXIT_GATE_TIMEOUT, EXIT_HEAD_MOVED, EXIT_HEAD_NOT_MAIN, EXIT_MARKERS, EXIT_MERGED_PREEXISTING_RED, EXIT_THREW, EXIT_PC_FROZEN, EXIT_USAGE_RC } from './mq-rc';
import { resolveSheetsConflict, sheetsConflictPlan } from './merge-queue-sheets-conflict';
import { parseArgs, headNotMainMessage, mergeMessage, TRAILER, type Args } from './merge-queue-args';
export { parseArgs, headNotMainMessage, mergeMessage, TRAILER, EXIT_HEAD_NOT_MAIN, type Args };
export const ADDITIVE_FILES = ['docs/REPO-MAP.md', 'src/core/index.ts'];

/** True when `pgrep -fl` output shows a gate.ts run that is not in a worktree (those do not hold main). */
export function gateOnMain(pgrepOut: string): boolean {
  return pgrepOut.split('\n').some((l) => l.includes('tools/ci/gate.ts') && !l.includes('worktrees') && !/pgrep/.test(l));
}

/**
 * Resolve diff3-style conflicts keeping both sides, only when each is additive (both sides start with the base part of the
 * hunk, which may be empty). Returns the resolved text, or undefined when any hunk is not additive or markers are malformed.
 */
export function resolveAdditive(text: string): string | undefined {
  const lines = text.split('\n');
  const out: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i] as string;
    if (!l.startsWith('<<<<<<< ')) {
      out.push(l);
      i++;
      continue;
    }
    const ours: string[] = [];
    const base: string[] = [];
    const theirs: string[] = [];
    let part = ours;
    let hasBase = false;
    let closed = false;
    for (i++; i < lines.length; i++) {
      const c = lines[i] as string;
      if (c.startsWith('||||||| ')) {
        part = base;
        hasBase = true;
      } else if (c === '=======') part = theirs;
      else if (c.startsWith('>>>>>>> ')) {
        closed = true;
        i++;
        break;
      } else part.push(c);
    }
    if (!closed || !hasBase) return undefined;
    const startsWithBase = (s: string[]): boolean => base.every((b, k) => s[k] === b);
    if (!startsWithBase(ours) || !startsWithBase(theirs)) return undefined;
    out.push(...base, ...ours.slice(base.length), ...theirs.slice(base.length));
  }
  return out.join('\n');
}

/** Split conflicted paths into those we may auto-resolve and those that force an abort. */
export function classifyConflicts(files: readonly string[]): { auto: string[]; hard: string[] } {
  return { auto: files.filter((f) => ADDITIVE_FILES.includes(f)), hard: files.filter((f) => !ADDITIVE_FILES.includes(f)) };
}

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8' });
const pgrep = (): string => spawnSync('pgrep', ['-fl', 'tools/ci/gate.ts'], { encoding: 'utf8' }).stdout ?? '';

async function main(): Promise<number> {
  const si = process.argv.indexOf('--status');
  if (si >= 0) {
    const branch = process.argv[si + 1];
    if (!branch) {
      console.error('usage: pnpm merge:queue --status <branch>');
      return EXIT_USAGE_RC;
    }
    const read = (f: string): string => (existsSync(f) ? readFileSync(f, 'utf8') : '');
    const dir = resolve(homedir(), 'claudetmp');
    const r = statusReport(read(resolve(dir, RUNNER_LOG)), read(resolve(dir, 'mq.queue')), branch);
    console.log(r.text);
    return r.rc;
  }
  if (process.argv.includes('--busy')) {
    const busy = mergeLockBusy({ root: lockRootFor(resolve(git(['rev-parse', '--git-common-dir']).trim())) });
    console.log(busy ? 'merge:queue busy' : 'merge:queue idle');
    return busy ? 0 : 1;
  }
  if (process.argv.includes('--retry-held')) return retryHeldMain();
  const args = parseArgs(process.argv.slice(2));
  if (!args) {
    console.error('usage: pnpm merge:queue [--keep-worktree] [--fix] [--allow-stale] [--timeout <sec>] <branch> "<subject>"');
    return EXIT_USAGE_RC;
  }
  const headMsg = headNotMainMessage(spawnSync('git', ['symbolic-ref', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim());
  if (headMsg) {
    console.error(headMsg);
    return EXIT_HEAD_NOT_MAIN;
  }
  const common0 = resolve(git(['rev-parse', '--git-common-dir']).trim());
  const frozenMsg = freezeRefusal({ frozen: isFrozen(common0), fix: args.fix });
  if (frozenMsg) {
    console.error(frozenMsg);
    const flags = [...(args.allowStale ? ['--allow-stale'] : []), ...(args.keepWorktree ? ['--keep-worktree'] : [])];
    const h = addHeld(readHeld(common0), { branch: args.branch, subject: args.subject, flags, time: new Date().toISOString() });
    if (h.added) writeHeld(common0, h.entries);
    console.error(heldLine(args.branch));
    return EXIT_PC_FROZEN;
  }
  const root = lockRootFor(common0);
  const reclaimLog = (line: string): void => {
    process.stderr.write(`merge-lock: ${line}\n`);
    try { appendFileSync(resolve(root, 'merge-lease.log'), `${new Date().toISOString()} ${line}\n`); } catch { /* log only */ }
  };
  const r = await withMergeLockAsync({ root, log: reclaimLog }, `merge:queue ${args.branch}`, () => mergeGuarded(args));
  if (r.locked) {
    console.error(`merge:queue: ${r.message}`);
    return EXIT_MERGE_LOCKED;
  }
  return r.value;
}

/** `merge:queue --retry-held`: merges every branch held under a freeze, in order, when the PC gate is not frozen (each merge is a child `merge:queue` run, so locks and checks are unchanged). Always exits 0; the summary line says what happened. */
function retryHeldMain(): number {
  const common = resolve(git(['rev-parse', '--git-common-dir']).trim());
  const held = readHeld(common);
  const r = retryHeld(held, {
    frozen: () => isFrozen(common),
    branchExists: (b) => spawnSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${b}`]).status === 0,
    merged: (b) => alreadyMerged(b, process.cwd()),
    run: (e) => spawnSync('pnpm', ['merge:queue', ...e.flags, e.branch, e.subject], { stdio: 'inherit' }).status ?? 1,
  });
  if (!r.frozen && held.length > 0) writeHeld(common, r.keep);
  console.log(r.summary);
  return 0;
}

/** `git rebase <main HEAD>` inside the branch's worktree; auto-resolves ideas/-only conflicts (bodies unioned), aborts and returns false on any other conflict or when the branch has no worktree. */
function rebaseInWorktree(branch: string): boolean {
  const wt = git(['worktree', 'list', '--porcelain']).split('\n\n').find((b) => b.includes(`branch refs/heads/${branch}`));
  const path = wt?.match(/^worktree (.+)$/m)?.[1];
  if (!path) return false;
  const r = spawnSync('git', ['rebase', git(['rev-parse', 'HEAD']).trim()], { cwd: path, encoding: 'utf8' });
  if (r.status === 0) return true;
  const run = (a: string[]) => spawnSync('git', a, { cwd: path, encoding: 'utf8', env: { ...process.env, GIT_EDITOR: 'true' } });
  for (let i = 0; i < 50; i++) {
    const un = run(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean);
    if (un.length !== 1 || un[0] !== OWED_LEDGER) break;
    const t = ledgerResolution((n) => {
      const o = run(['show', `:${String(n)}:${OWED_LEDGER}`]);
      return o.status === 0 ? o.stdout : undefined;
    });
    if (t === undefined) break;
    writeFileSync(resolve(path, OWED_LEDGER), t);
    run(['add', OWED_LEDGER]);
    if (run(['rebase', '--continue']).status === 0) return true;
  }
  const ok = resolveIdeasRebase({
    unmerged: () => run(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean),
    stage: (n, f) => {
      const o = run(['show', `:${String(n)}:${f}`]);
      return o.status === 0 ? o.stdout : undefined;
    },
    write: (f, text) => {
      writeFileSync(resolve(path, f), text);
      run(['add', f]);
    },
    next: () => run(['rebase', '--continue']).status === 0,
    moved: (side, f) => {
      const ref = side === 2 ? 'HEAD' : 'REBASE_HEAD';
      const base = f.slice(f.lastIndexOf('/') + 1);
      const hit = run(['ls-tree', '-r', '--name-only', ref, '--', 'ideas/']).stdout.split('\n').find((p) => p !== f && p.slice(p.lastIndexOf('/') + 1) === base);
      if (!hit) return undefined;
      const o = run(['show', `${ref}:${hit}`]);
      return o.status === 0 ? { path: hit, text: o.stdout } : undefined;
    },
    remove: (f) => void run(['rm', '-f', '--', f]),
  });
  if (!ok) run(['rebase', '--abort']);
  return ok;
}

/** Resolved ledger text from index stages 1 (base), 2 (main), 3 (branch); undefined when a stage is missing or unparseable. */
function ledgerResolution(stage: (n: number) => string | undefined): string | undefined {
  const [b, o, t] = [stage(1), stage(2), stage(3)];
  return b === undefined || o === undefined || t === undefined ? undefined : resolveLedgerConflict(b, o, t);
}

/** Runs the merge; a throw after `git merge` started aborts an unfinished merge (a landed merge commit stays) and returns EXIT_THREW with the reason. */
export async function mergeGuarded(args: Args, run: (a: Args, mergeStarting: () => void) => Promise<number> = mergeLocked, cwd?: string): Promise<number> {
  let started = false; // set just before our `git merge`; a throw before that must not abort someone else's half-finished merge
  try {
    return await run(args, () => {
      started = true;
    });
  } catch (e) {
    const abort = started ? spawnSync('git', ['merge', '--abort'], { encoding: 'utf8', cwd }) : undefined;
    console.error(`merge:queue: threw: ${e instanceof Error ? e.message : String(e)}; ${abort ? `git merge --abort ${abort.status === 0 ? 'done' : 'not needed'}` : 'threw before our merge started, no merge abort'}; the branch is untouched`);
    return EXIT_THREW;
  }
}

/** Resets main to `pre` only when HEAD (re-read now) is still our merge commit on `pre`; returns false and says why otherwise. */
export function resetIfOurs(pre: string, mergeSha: string, cwd?: string): boolean {
  const g = (a: string[]) => spawnSync('git', a, { encoding: 'utf8', cwd });
  const dirty = dirtyMainMessage(g(['status', '--porcelain', '--untracked-files=no']).stdout);
  if (dirty) {
    console.error(`merge:queue: tracked edits appeared in main during the merge; not resetting (they would be lost): ${dirty}`);
    return false;
  }
  const head = g(['rev-parse', 'HEAD']).stdout.trim();
  const fp = g(['rev-parse', `${head}^1`]);
  const msg = resetRefusal({ pre, head, merge: mergeSha, firstParent: fp.status === 0 ? fp.stdout.trim() : '' });
  if (msg) {
    console.error(`merge:queue: ${msg}`);
    return false;
  }
  return g(['reset', '--hard', pre]).status === 0;
}

async function mergeLocked(args: Args, mergeStarting: () => void = () => undefined): Promise<number> {
  if (alreadyMerged(args.branch, process.cwd())) {
    console.log(`mq: skip ${args.branch} (already on main)`);
    return 0;
  }
  if (!args.allowStale) {
    const fresh = ensureForkFresh(args.branch, { behind: () => forkBehind(args.branch, process.cwd()), rebase: () => rebaseInWorktree(args.branch) });
    if (!fresh.ok) {
      console.error(`merge:queue: ${fresh.message}`);
      return EXIT_STALE_FORK;
    }
    if (fresh.rebased) console.log(`merge:queue: ${args.branch} was a stale fork; auto-rebased onto main once`);
  }
  const changed = spawnSync('git', ['diff', '--name-only', `HEAD...${args.branch}`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  const deleted = spawnSync('git', ['diff', '--name-only', '--diff-filter=D', `HEAD...${args.branch}`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  const tipSubject = spawnSync('git', ['log', '-1', '--format=%s', args.branch], { encoding: 'utf8' }).stdout.trim();
  const delMsg = deletedTestsMessage(args.branch, deleted, tipSubject);
  if (delMsg) {
    console.error(`merge:queue: ${delMsg}`);
    return EXIT_DELETED_TESTS;
  }
  const added = spawnSync('git', ['diff', '--name-only', '--diff-filter=A', `HEAD...${args.branch}`], { encoding: 'utf8' }).stdout.split('\n').filter(Boolean);
  const twinMsg = doneTwinMessage(args.branch, added, (slug) => {
    const f = `ideas/done/${slug}.md`;
    return added.includes(f) || spawnSync('git', ['cat-file', '-e', `HEAD:${f}`]).status === 0;
  });
  if (twinMsg) {
    console.error(`merge:queue: ${twinMsg}`);
    return EXIT_DONE_TWIN;
  }
  const notMoved = ideaNotMovedMessage(args.subject, (slug) => spawnSync('git', ['cat-file', '-e', `${args.branch}:ideas/brainstorm/${slug}.md`]).status === 0);
  if (notMoved) {
    console.error(notMoved);
    return EXIT_IDEA_NOT_MOVED;
  }
  console.log(`merge:queue: ${riskLaneLine(changed)} (shadow only unless .claude/optimistic-merge.on)`);
  const dirty0 = dirtyMainMessage(git(['status', '--porcelain', '--untracked-files=no'])); // before any gate wait: a dirty main never waits
  if (dirty0) {
    console.error(dirty0);
    return EXIT_DIRTY_MAIN;
  }
  const t0 = Date.now();
  while (gateOnMain(pgrep())) {
    if (Date.now() - t0 > args.timeoutSec * 1000) {
      console.error('merge:queue: a gate holds main; timed out');
      return EXIT_GATE_TIMEOUT;
    }
    await sleep(15000);
  }
  const dirty = dirtyMainMessage(git(['status', '--porcelain', '--untracked-files=no']));
  if (dirty) {
    console.error(dirty);
    return EXIT_DIRTY_MAIN;
  }
  const pre = git(['rev-parse', 'HEAD']).trim();
  mergeStarting();
  const m = spawnSync('git', ['-c', 'merge.conflictstyle=diff3', 'merge', '--no-ff', args.branch, '-m', mergeMessage(args.subject)], { encoding: 'utf8' });
  if (m.status !== 0) {
    const files = git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean);
    if (isIdeasOnly(files)) {
      const stage = (n: number, f: string): string | undefined => {
        const r = spawnSync('git', ['show', `:${String(n)}:${f}`], { encoding: 'utf8' });
        return r.status === 0 ? r.stdout : undefined;
      };
      const sides = files.map((f) => ({ f, o: stage(2, f), t: stage(3, f) }));
      if (sides.every((x) => x.o !== undefined && x.t !== undefined)) {
        const unions = sides.map((x) => ({ f: x.f, text: mergeIdeaSides(x.f, x.o as string, x.t as string) }));
        const bad = unions.filter((u) => hasConflictMarkers(u.text)).map((u) => u.f);
        if (bad.length) {
          spawnSync('git', ['merge', '--abort']);
          console.error(`merge:queue: ideas-only union would contain conflict markers (a side already has them): ${bad.join(', ')}; merge aborted, nothing landed`);
          return EXIT_MARKERS;
        }
        for (const u of unions) {
          writeFileSync(u.f, u.text);
          git(['add', u.f]);
        }
        git(['commit', '--no-edit']);
        console.log(`merge:queue: auto-resolved ideas-only conflicts (bodies unioned) in ${files.join(', ')}`);
        return afterMerge(args, changed, pre);
      }
    }
    if (sheetsConflictPlan(files) === 'repack') {
      const cp = (a: string[]): number => spawnSync('corepack', a, { stdio: 'inherit' }).status ?? 1;
      if (resolveSheetsConflict({ git: (a) => spawnSync('git', a, { stdio: 'inherit' }).status ?? 1, corepack: cp })) {
        git(['commit', '--no-edit']);
        console.log('merge:queue: auto-resolved sheets.generated.json (took theirs, assets:sheets, sprite-sheets test passed)');
        return afterMerge(args, changed, pre);
      }
      spawnSync('git', ['merge', '--abort']);
      console.error('merge:queue: sheets.generated.json repack or its test failed; merge aborted');
      return EXIT_CONFLICT;
    }
    const plan = conflictPlan({ files, additive: ADDITIVE_FILES, resolvable: (f) => resolveAdditive(readFileSync(f, 'utf8')) !== undefined });
    if (plan.action === 'ledger') {
      const text = ledgerResolution((n) => {
        const r = spawnSync('git', ['show', `:${String(n)}:${OWED_LEDGER}`], { encoding: 'utf8' });
        return r.status === 0 ? r.stdout : undefined;
      });
      if (text !== undefined) {
        writeFileSync(OWED_LEDGER, text);
        git(['add', OWED_LEDGER]);
        git(['commit', '--no-edit']);
        console.log(`merge:queue: auto-resolved ${OWED_LEDGER} (main's ledger, branch deletions re-applied)`);
        return afterMerge(args, changed, pre);
      }
    }
    if (plan.action !== 'additive') {
      spawnSync('git', ['merge', '--abort']);
      console.error(`merge:queue: merge aborted; conflicts in: ${files.join(', ') || '(none listed)'}\n${m.stderr}`);
      return plan.action === 'abort' ? plan.rc : EXIT_CONFLICT; // ideas-union or ledger here means not resolvable
    }
    const auto = plan.files;
    const resolved = auto.map((f) => ({ f, t: resolveAdditive(readFileSync(f, 'utf8')) }));
    for (const r of resolved) {
      writeFileSync(r.f, r.t as string);
      git(['add', r.f]);
    }
    git(['commit', '--no-edit']);
    console.log(`merge:queue: auto-resolved additive conflicts in ${auto.join(', ')}`);
  }
  return afterMerge(args, changed, pre);
}

/** Re-runs one failing step on a throwaway worktree of the pre-merge parent; `passed` is true when it passes there, `out` is its output. */
function runOnParent(parent: string, step: string[]): { passed: boolean; out: string } {
  const dir = resolve('.scratch', 'merge-queue-parent');
  spawnSync('git', ['worktree', 'remove', '--force', dir]);
  mkdirSync(resolve('.scratch'), { recursive: true });
  try {
    git(['worktree', 'add', '--detach', dir, parent]);
    if (!existsSync(resolve(dir, 'node_modules'))) symlinkSync(resolve('node_modules'), resolve(dir, 'node_modules'));
    const r = spawnSync('corepack', step, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28 });
    return { passed: r.status === 0, out: `${r.stdout ?? ''}\n${r.stderr ?? ''}`.split(dir).join(process.cwd()) };
  } finally {
    spawnSync('git', ['worktree', 'remove', '--force', dir]);
  }
}

/** Repoints ideas/ links to ideas the branch moved between folders, amending the merge commit (nothing else is touched). */
function repointMovedIdeas(pre: string): void {
  const moves = ideaMovesFromNameStatus(git(['diff', '-M', '--name-status', '--diff-filter=R', pre, 'HEAD', '--', 'ideas/']).split('\n').filter(Boolean));
  if (!moves.length) return;
  const upd = repointMovedIdeaLinks(loadIdeaFiles('ideas'), moves);
  const names = Object.keys(upd);
  if (!names.length) return;
  for (const k of names) {
    writeFileSync(`ideas/${k}`, upd[k] as string);
    git(['add', `ideas/${k}`]);
  }
  git(['commit', '--amend', '--no-edit']);
  console.log(`merge:queue: repointed idea links to moved ideas in ${names.join(', ')}`);
}

async function afterMerge(args: Args, changed: string[], pre: string): Promise<number> {
  if (git(['rev-parse', 'HEAD']).trim() !== pre) repointMovedIdeas(pre);
  const mergeSha = git(['rev-parse', 'HEAD']).trim(); // the merge commit we made; every reset below re-reads HEAD and requires it to equal this
  if (mergeSha !== pre) {
    const revMsg = silentRevertMessage(args.branch, silentRevertsInRepo(process.cwd(), pre, args.branch, (f) => ADDITIVE_FILES.includes(f) || f === OWED_LEDGER || f.startsWith('ideas/')));
    if (revMsg) {
      console.error(`merge:queue: ${revMsg}`);
      if (!resetIfOurs(pre, mergeSha)) return EXIT_HEAD_MOVED;
      console.error(`merge:queue: reset main to ${pre}; ${args.branch} not merged`);
      return EXIT_SILENT_REVERT;
    }
  }
  if (mergeSha !== pre) {
    const note = ideaShipsNoteInRepo(process.cwd(), pre, args.branch); // warn-only: never refuses
    if (note) console.log(note);
  }
  const markers = spawnSync('git', ['grep', '-nE', CONFLICT_MARKER_GREP], { encoding: 'utf8' });
  if (markers.status === 0) {
    console.error(`merge:queue: conflict markers found:\n${markers.stdout}`);
    if (mergeSha !== pre) {
      if (!resetIfOurs(pre, mergeSha)) return EXIT_HEAD_MOVED; // refuse to land: main goes back to the pre-merge sha, the branch is kept
      console.error(`merge:queue: reset main to ${pre}; ${args.branch} not merged`);
    }
    return EXIT_MARKERS;
  }
  const badJson = invalidJsonFiles(jsonFilesToCheck(changed, existsSync).map((path) => ({ path, text: readFileSync(path, 'utf8') })));
  if (badJson.length) {
    console.error(`merge:queue: refusing to land ${args.branch}, invalid JSON:\n${badJson.join('\n')}`);
    if (mergeSha !== pre) {
      if (!resetIfOurs(pre, mergeSha)) return EXIT_HEAD_MOVED;
      console.error(`merge:queue: reset main to ${pre}; ${args.branch} not merged`);
    }
    return EXIT_INVALID_JSON;
  }
  const common = resolve(git(['rev-parse', '--git-common-dir']).trim());
  const plan = postMergeMode({ flagOn: flagExists(process.cwd()), frozen: isFrozen(common), fix: args.fix, changed, noLaptopGates: noLaptopGatesOn(process.cwd()) });
  const label = plan.mode === 'skip' ? 'typecheck only (no-laptop-gates)' : plan.mode === 'optimistic' ? 'cheap check' : 'gate:fast';
  if (plan.mode === 'skip') console.log(`merge:queue: ${plan.reason}`);
  if (plan.mode === 'optimistic') console.log(`merge:queue: optimistic merge (${plan.reason}); tsc -b + lint of changed files only`);
  else if (flagExists(process.cwd())) console.log(`merge:queue: optimistic mode off (${plan.reason}); full gate:fast`);
  if (plan.mode === 'optimistic') await waitForLoad({ readLoad: () => loadavg()[0] ?? 0, sleep, log: (l) => console.error(l) });
  const cmds = postMergeSteps(plan.mode, changed, existsSync);
  const res = runSteps(cmds, (c) => {
    const tStep = Date.now();
    const r = spawnSync('corepack', c, { encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, TTE_CPU_SLOT_QUEUE: '1' } });
    const slow = slowCheckLine(args.branch, c.join(' '), Date.now() - tStep);
    if (slow) console.error(slow);
    process.stdout.write(r.stdout ?? '');
    process.stderr.write(r.stderr ?? '');
    return { status: r.status ?? 1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
  });
  const { status, failedCmd, out } = res;
  if (plan.mode === 'optimistic') {
    const recent = runRecentTests(existsSync); // warn only: the merge is done
    console.log(`merge:queue: recent merged tests: ${String(recent.files.length)} files${recent.warn ? ' RED' : ' pass'}`);
    if (recent.warn) console.error(recent.warn);
  }
  let note = '';
  if (failedCmd) {
    const head = git(['rev-parse', 'HEAD']).trim();
    const name = failedCmd.join(' ');
    if (head !== pre) {
      const parentRun = runOnParent(pre, failedCmd);
      const v = redVerdict([name], { [name]: parentRun.passed });
      if (v.action === 'keep') {
        const pv = preexistingVerdict({ merged: failureSignatures(out, process.cwd()), parent: failureSignatures(parentRun.out, process.cwd()), changed, parentStepFailed: !parentRun.passed });
        if (!pv.preexisting) {
          v.action = 'revert';
          console.error(`merge:queue: failures not on the parent or in changed files: ${pv.newSignatures.join('; ')}`);
        }
      }
      if (v.action === 'revert') {
        const stray = ratchetUntrackedKeep(failedCmd, git(['ls-files', '--others', '--exclude-standard']).split('\n').filter(Boolean), out);
        if (stray.length) {
          v.action = 'keep';
          console.error(`merge:queue: ratchet failed with untracked inputs the clean parent lacks; keeping the merge (warn): ${stray.join(', ')}`);
        }
      }
      if (v.action === 'revert') {
        if (!resetIfOurs(pre, mergeSha)) return EXIT_HEAD_MOVED;
        console.error(`merge:queue: reverted; new red: ${name}\n${plan.mode === 'skip' ? firstErrorLines(out).join('\n') : tail(out)}`);
        return EXIT_NEW_RED;
      }
      note = v.action === 'keep' ? ' (pre-existing: also fails on the parent)' : '';
    }
  }
  const g = { status };
  console.log(`merge:queue: merged ${args.branch}; ${label} ${g.status === 0 ? 'pass' : 'FAIL'}${note}; not pushed`);
  if (g.status === 0) {
    const pc = pcRunAfterMerge({ subject: args.subject, branch: args.branch, frozen: isFrozen(common) });
    if (pc.submit) console.log(`merge:queue: PC run ${triggerPcRun(process.cwd())}`);
  }
  if (g.status === 0) releaseClaims(lockRootFor(common), args.branch); // S15: free this branch's shared-file/sim claims
  if (g.status === 0) console.log(`merge:queue: worktree: ${removeBranchWorktree(args, common)}`);
  return g.status === 0 ? 0 : EXIT_MERGED_PREEXISTING_RED;
}

if (process.argv[1]?.endsWith('merge-queue.ts')) void main().then((c) => process.exit(c));

/** True when some process (a builder's gate/vitest) has its cwd inside `path`. Injectable runner for tests; lsof failure means not busy. */
export function worktreeBusy(path: string, run: () => string = () => spawnSync('lsof', ['-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).stdout ?? ''): boolean {
  return busyFromLsof(run(), path);
}

/** Removes the merged branch's worktree per cleanupPlan; returns the one outcome line. Never uses -D and never stashes. */
function removeBranchWorktree(args: Args, common: string): string {
  const wt = git(['worktree', 'list', '--porcelain']).split('\n\n').find((b) => b.includes(`branch refs/heads/${args.branch}`));
  const path = wt?.match(/^worktree (.+)$/m)?.[1];
  const statusLines = path ? spawnSync('git', ['status', '--porcelain'], { cwd: path, encoding: 'utf8' }).stdout.split('\n').filter(Boolean) : [];
  const busy = path ? worktreeBusy(path) : false;
  const plan = cleanupPlan({ keepWorktree: args.keepWorktree, path, cwd: process.cwd(), statusLines, busy });
  if (plan.action === 'keep' || !path) return `kept ${path ?? args.branch} (${plan.reason})`;
  let archived = '';
  if (plan.archiveUntracked) {
    const dest = resolve(dirname(common), '.scratch', 'wt-archive', basename(path));
    const files = spawnSync('git', ['ls-files', '--others', '--exclude-standard', '-z'], { cwd: path, encoding: 'utf8' }).stdout.split('\0').filter(Boolean);
    let big = 0;
    for (const f of files) {
      if (statSync(resolve(path, f)).size > 5 * 1024 * 1024) big++;
      else {
        mkdirSync(dirname(resolve(dest, f)), { recursive: true });
        copyFileSync(resolve(path, f), resolve(dest, f));
      }
    }
    archived = `; archived ${String(files.length - big)} file(s) to ${dest}${big ? `, ${String(big)} over 5 MB not copied` : ''}`;
  }
  spawnSync('git', ['worktree', 'unlock', path]);
  const rm = spawnSync('git', ['worktree', 'remove', '--force', path], { encoding: 'utf8' });
  if (rm.status !== 0) return `kept ${path} (git worktree remove failed: ${rm.stderr.trim()})`;
  const br = spawnSync('git', ['branch', '-d', args.branch], { encoding: 'utf8' });
  return `removed ${path} (${plan.reason}${archived}); branch ${br.status === 0 ? 'deleted (merged)' : 'kept'}`;
}
