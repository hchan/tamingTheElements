/**
 * `tsx tools/ci/mq-runner.ts [queue-file]`: single serial merge runner (was ~/claudetmp/mq-runner.sh). Next-row order: `--fix` rows, then docs-only rows (branch diff touches only docs/ or ideas/ `*.md`), then queue order. Queue lines are
 * `branch<TAB>subject` (default ~/claudetmp/mq.queue). Each pass dedupes the queue by branch, skips branches with nothing
 * ahead of main, runs `pnpm merge:queue`, and on rc 4, 5, 7, 8 or 10 (rc 8 and rc 20 first merge main into a clean branch worktree and requeue once per branch; rc 6, 13 and 17 keep the row and wait, every other rc drops it after logging `mq: <branch> rc=N`; a third field `--fix` makes the row run `merge:queue --fix`) appends a resolve-and-requeue brief to ready.md.
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, unlinkSync, mkdirSync, readFileSync, fstatSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { mqDir } from './mq-dir';
import { conflictSuffix, repoRedSuffix, takeConflicts, takeRepoRed } from './mq-repo-red-note';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { markersSuffix, rcWithMarkers, scanMarkers } from './mq-markers';
import { isFrozen, lockRootFor } from './merge-queue-pure';
import { releaseClaims } from './pool-claim-store';
import { coordDir, readCoord } from './coord-state';
import { changedPathsArgs, isDocsOnlyPaths, EXIT_STALE_BASE, runnerArgsError, RUNNER_LOG, STOP_FILE, STOP_LINE, stopRequested, dedupeQueue, dedupeRaw, claimSlugsFor, refusalSuffix, rewriteQueue, emitRunnerLine, type QueueIo, skipLine, isStaleBase, staleBaseArgs, dropsRow, mergeQueueArgs, nextRow, parseQueueLine, queueBranch, removeRow, resolveBrief } from './mq-runner-pure';

import { gitHealDeps, healDeletedTests, healRc21, retrySilentRevert, retryStaleFork } from './mq-auto-merge-main';
import { EXIT_DELETED_TESTS, EXIT_NEW_REPO_RED, EXIT_SILENT_REVERT, EXIT_STALE_FORK } from './mq-rc';
import { gatherRc21Facts, rc21Hints } from './mq-rc21-hints';
import { sleep } from '../sleep';
import { endLine, startLine } from './mq-row-timings';
import { createHeldLog } from './mq-held-log';

/** The one log cap, shared with the launchd jobs (tte-run.sh). */
const TRIM_LOG = fileURLToPath(new URL('./launchd/trim-log.sh', import.meta.url));

async function main(): Promise<void> {
  const argsError = runnerArgsError(process.argv.slice(2));
  if (argsError) {
    console.error(argsError);
    process.exit(2);
  }
  const q = process.argv[2] ?? join(mqDir(), 'mq.queue');
  if (!existsSync(q)) writeFileSync(q, '');
  const common = resolve(spawnSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).stdout.trim());
  // Every rewrite re-reads the live file and renames a temp over it, so a plain `>>` append from mq-add.sh is never lost.
  const tmp = `${q}.rewrite.tmp`;
  const io: QueueIo = { read: () => readFileSync(q, 'utf8'), size: () => statSync(q).size, writeTmp: (t) => writeFileSync(tmp, t), commit: () => renameSync(tmp, q) };
  const emit = (l: string): void => emitRunnerLine(l, stdoutIsFile(join(mqDir(), RUNNER_LOG)), (x) => console.log(x), (x) => appendFileSync(join(mqDir(), RUNNER_LOG), x));
  const healed = new Set<string>(); // rc 9 auto-heal runs once per branch
  const healed21 = new Set<string>(); // rc 21 known-fix heal runs once per branch
  const retried20 = new Set<string>(); // rc 20 merge-main retry runs once per branch
  const retried8 = new Set<string>(); // rc 8 merge-main retry runs once per branch
  const heldLog = createHeldLog(); // rc 6/13/17 passes log once per state change plus a 30 min heartbeat
  for (;;) {
    // Graceful stop (mq-runner-stop.sh): checked only here, between merges, so no in-flight merge loses its result line or row drop.
    if (stopRequested(existsSync, mqDir())) {
      unlinkSync(join(mqDir(), STOP_FILE));
      emit(STOP_LINE);
      process.exit(0);
    }
    const raw = readFileSync(q, 'utf8').split('\n');
    const lines = dedupeQueue(raw);
    if (lines.length !== raw.filter(Boolean).length) rewriteQueue(io, dedupeRaw);
    const line = nextRow(lines, isFrozen(common), (b) => isDocsOnlyPaths(spawnSync('git', changedPathsArgs(b), { encoding: 'utf8', timeout: 30000 }).stdout.split('\n').filter(Boolean)));
    if (!line) {
      await sleep(15000);
      continue;
    }
    const branch = queueBranch(line);
    const row = parseQueueLine(line);
    const subject = row.subject;
    // Reread at drop time: mq-add.sh may have appended rows during the merge (minutes); rewriting from the stale snapshot lost them.
    const drop = (): void => void rewriteQueue(io, (cur) => removeRow(cur, line));
    const ahead = spawnSync('git', ['rev-list', '--count', `main..${branch}`], { encoding: 'utf8' });
    if (ahead.status !== 0 || ahead.stdout.trim() === '0') {
      emit(skipLine(branch));
      drop();
      continue;
    }
    // Between merges, so none is writing the log. Cuts only when this runner's stdout is the log, opened for append.
    spawnSync('sh', [TRIM_LOG, mqDir(), 'mq-runner\\.log'], { stdio: 'inherit', timeout: 60_000 });
    const rowStart = Date.now();
    if (!heldLog.quiet(branch)) emit(startLine(branch, rowStart));
    const stale = isStaleBase(spawnSync('git', staleBaseArgs(branch)).status);
    if (stale) console.log(`mq: refuse ${branch}: stale base`);
    const mergeRc = stale ? EXIT_STALE_BASE : (spawnSync('corepack', mergeQueueArgs(row), { stdio: 'inherit' }).status ?? 1);
    if (!dropsRow(mergeRc)) {
      for (const l of heldLog.held(branch, mergeRc, Date.now(), rowStart, lines.length)) emit(l);
      await sleep(30000);
      continue;
    }
    heldLog.clear(branch);
    if (mergeRc === EXIT_DELETED_TESTS && !healed.has(branch)) {
      healed.add(branch);
      if (healDeletedTests(branch, gitHealDeps)) {
        console.log(`mq: ${branch} rc=9 auto-healed (merged main, restored deleted test files); requeued once`);
        emit(endLine(branch, Date.now(), rowStart, mergeRc));
        continue; // the row stays; the next pass re-runs merge:queue
      }
    }
    if (mergeRc === EXIT_SILENT_REVERT && retrySilentRevert(branch, retried20, gitHealDeps)) {
      console.log(`mq: ${branch} rc=20 merged main into the branch; requeued once`);
      emit(endLine(branch, Date.now(), rowStart, mergeRc));
      continue;
    }
    if (mergeRc === EXIT_STALE_FORK && retryStaleFork(branch, retried8, gitHealDeps)) {
      console.log(`mq: ${branch} rc=8 merged main into the branch; requeued once`);
      emit(endLine(branch, Date.now(), rowStart, mergeRc));
      continue;
    }
    const scan = scanMarkers();
    const rc = rcWithMarkers(mergeRc, scan);
    const reds = takeRepoRed(mqDir());
    if (rc === EXIT_NEW_REPO_RED && healRc21(branch, reds, healed21, { worktreeOf: gitHealDeps.worktreeOf, cwd: process.cwd(), base: 'main', today: new Date().toISOString().slice(0, 10) })) {
      console.log(`mq: ${branch} rc=21 auto-healed (known fix committed on the branch); requeued once`);
      continue;
    }
    const done = `mq: ${branch} rc=${String(rc)} ${markersSuffix(scan)}${repoRedSuffix(rc, reds)}${conflictSuffix(rc, takeConflicts(mqDir()))}${refusalSuffix(rc)}`;
    emit(done);
    if (rc === EXIT_NEW_REPO_RED) {
      try {
        for (const h of rc21Hints(reds, gatherRc21Facts(process.cwd(), 'main', branch))) emit(`mq-hint: ${branch} ${h}`);
      } catch { /* hints are best effort */ }
    }
    if (rc === 0) for (const slug of claimSlugsFor(branch, subject)) releaseClaims(lockRootFor(common), slug); // landed: free its pool claims even if isMerged missed it
    const dir = coordDir(common);
    const brief = resolveBrief(branch, subject, rc, readCoord(dir, 'ready.md'), scan.first);
    if (brief) {
      mkdirSync(dir, { recursive: true });
      appendFileSync(join(dir, 'ready.md'), brief);
    }
    emit(endLine(branch, Date.now(), rowStart, rc));
    drop();
  }
}

/** True when fd 1 is the same file as `path` (stdout redirected into the runner log). */
function stdoutIsFile(path: string): boolean {
  try {
    const a = fstatSync(1);
    const b = statSync(path);
    return a.isFile() && a.ino === b.ino && a.dev === b.dev;
  } catch { return false; }
}

if (process.argv[1]?.endsWith('mq-runner.ts')) void main();
