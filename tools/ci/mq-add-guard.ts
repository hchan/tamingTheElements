/**
 * Guard and row printer for `mq-add.sh` (run through `corepack pnpm exec tsx`, never bare `tsx`).
 *   tsx mq-add-guard.ts guard <branch> <repoDir>   exit 0 clean, 79 stray base commits, 80 rolled-back merge, 81 sim-dark claim touching goldens/baselines/SIM_VERSION, 1 on any other failure
 *   tsx mq-add-guard.ts row <branch>               after the append: prints "row L of D, oldest Xm"
 * A stray commit is one in `main..branch` (merges excluded) that is neither a `wip-marker` nor tagged with the same
 * `(<slug>)` as the branch tip, and that was already on the branch at creation (reflog; later commits are its own work): a worktree cut from a stale base carries other work. `MQ_ADD_ALLOW_STRAY=1` skips the check.
 *   tsx mq-add-guard.ts checks <branch> <repoDir>  warns on several own commits; refuses (78) files outside the idea's
 *                                                  `## Files` brief (the idea named by the row subject's `(slug)`, else the tip's),
 *                                                  eslint errors and red touched tests. `MQ_ADD_SKIP_CHECKS=1` skips.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { mqDir } from './mq-dir';
import { MQ_ADD_ALREADY_QUEUED, MQ_ADD_CHECKS_REFUSED, MQ_ADD_ROLLED_BACK_MERGE, MQ_ADD_SIM_DARK_BREACH, MQ_ADD_STRAY_COMMITS } from './mq-rc';
import { isSimDarkClaim, simDarkBreaches, simDarkMessage } from './mq-add-sim-dark';
import { lockRootFor } from './merge-queue-pure';
import { parseQueueLine, upgradeToFix } from './mq-runner-pure';
import { revertedFile, revertedRefusal } from './mq-reverted-shas';
import { brainstormSubjectRefusal, ideaChecks, realRunners } from './mq-add-idea-checks';
import { rolledBackRefusal } from './rolled-back-merges';
import { timeoutGuardViolations } from './timeout-guard-scan';
import { treeGuardTests } from './mq-add-tree-guards';
import { recoveryHint } from './mq-add-guard-hint';
import { queueTestEnv } from './mq-test-env';

/** Exit code of the own-checks refusal (the stray-commit guard exits MQ_ADD_STRAY_COMMITS = 79; 75-77 are cpu-slot codes). */
export const CHECKS_REFUSED = MQ_ADD_CHECKS_REFUSED;

export interface Commit { sha: string; subject: string }

/** The trailing `(slug)` tag of a subject, if any. */
export function slugTag(subject: string): string | undefined {
  return /\(([^()\s]+)\)\s*$/.exec(subject)?.[1];
}

/** Commits (newest first, tip first) that are not the branch's own work. */
export function strayCommits(commits: Commit[], base?: ReadonlySet<string>): Commit[] {
  const tip = commits[0];
  if (!tip) return [];
  const tag = slugTag(tip.subject);
  const count = new Map<string, number>();
  for (const c of commits) { const t = slugTag(c.subject); if (t !== undefined) count.set(t, (count.get(t) ?? 0) + 1); }
  // Own: the tip's tag, a tag the tip subject names (fix-up "Fix lint of x-1 (x-fix)"), or a tag shared by several of the branch's commits.
  const own = (t: string | undefined): boolean => t !== undefined && (t === tag || (count.get(t) ?? 0) > 1 || tip.subject.includes(t));
  // `base` (when known): only commits that were already on the branch at its creation can be stray; later commits are its own work.
  return commits.slice(1).filter((c) => c.subject !== 'wip-marker' && !own(slugTag(c.subject)) && (base === undefined || base.has(c.sha)));
}

/** Shas in `main..<creation point of branch>` (from its reflog), or undefined when the creation point is unknown. */
export function baseShas(branch: string, repo: string): Set<string> | undefined {
  try {
    const entries = execFileSync('git', ['reflog', 'show', '--format=%H%x09%gs', `refs/heads/${branch}`, '--'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }).split('\n').filter(Boolean);
    const [sha, msg] = (entries[entries.length - 1] ?? '').split('\t');
    if (!sha || !msg?.startsWith('branch: Created from')) return undefined;
    return new Set(execFileSync('git', ['rev-list', `main..${sha}`, '--'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 }).split('\n').filter(Boolean));
  } catch { return undefined; }
}

export function strayMessage(branch: string, stray: Commit[], all?: Commit[], sources?: ReadonlyMap<string, string[]>): string {
  if (all) return `mq-add: REFUSED ${branch}: ${stray.length} commit(s) not in main and not this branch's own work (stray base commits).\n${recoveryHint(all, stray, sources)}\nOr set MQ_ADD_ALLOW_STRAY=1 if they are intended.`;
  const list = stray.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}`).join('\n');
  return `mq-add: REFUSED ${branch}: ${stray.length} commit(s) not in main and not this branch's own work (stray base commits):\n${list}\nRebase the branch onto main or set MQ_ADD_ALLOW_STRAY=1 if they are intended.`;
}

/** Deny-listed shas (tools/ci/mq-stale-ancestors.txt: one sha or prefix per line, `#` comments) found in the branch with a subject slug other than the tip's. */
export function staleAncestors(commits: Commit[], denyText: string): Commit[] {
  const deny = denyText.split('\n').map((l) => l.replace(/#.*/, '').trim()).filter((l) => l.length >= 7);
  const tag = commits[0] ? slugTag(commits[0].subject) : undefined;
  return commits.filter((c) => deny.some((d) => c.sha.startsWith(d)) && (slugTag(c.subject) === undefined || slugTag(c.subject) !== tag));
}

export function staleMessage(branch: string, stale: Commit[], all?: Commit[], sources?: ReadonlyMap<string, string[]>): string {
  if (all) return `mq-add: REFUSED ${branch}: known-bad stale ancestor commit(s) (tools/ci/mq-stale-ancestors.txt).\n${recoveryHint(all, stale, sources)}\nRebuild by cherry-picking \`git log --no-merges main..${branch}\` minus ${stale.length === 1 ? 'that sha' : 'those shas'} onto fresh main (the command above does exactly that).`;
  const list = stale.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}`).join('\n');
  return `mq-add: REFUSED ${branch}: known-bad stale ancestor commit(s) (tools/ci/mq-stale-ancestors.txt):\n${list}\nRebuild by cherry-picking \`git log --no-merges main..${branch}\` minus ${stale.length === 1 ? 'that sha' : 'those shas'} onto fresh main.`;
}

/** Minutes between two epoch-second values, floored, never negative. */
export function ageMinutes(nowSec: number, thenSec: number): number {
  return Math.max(0, Math.floor((nowSec - thenSec) / 60));
}

/** "row L of D, oldest Xm": L is the 1-based line of the appended (last) row, D the number of rows, X the oldest row's age. */
export function rowText(queueText: string, oldestMin: number): string {
  const lines = queueText.split('\n');
  if (lines[lines.length - 1] === '') lines.pop();
  return `row ${lines.length} of ${lines.filter((l) => l !== '').length}, oldest ${oldestMin}m`;
}

/** Oldest add time (epoch s) among the branches currently queued, from `<epoch><TAB><branch>` sidecar lines; nowSec when unknown. */
export function oldestAdded(queueText: string, added: string, nowSec: number): number {
  const queued = new Set(queueText.split('\n').filter(Boolean).map((l) => l.split('\t')[0] ?? ''));
  const latest = new Map<string, number>();
  for (const l of added.split('\n')) {
    const [e, b] = l.split('\t');
    if (b && queued.has(b) && Number.isFinite(Number(e))) latest.set(b, Number(e));
  }
  let oldest = nowSec;
  for (const b of queued) oldest = Math.min(oldest, latest.get(b) ?? nowSec);
  return oldest;
}

/** True when the commit belongs to the WP: its subject names the WP id, or it touches only that WP's idea file (ideas/**) or tools/ci/e2e-durations.json. */
export function belongsToWp(c: Commit, wpId: string, files: string[]): boolean {
  if (c.subject.includes(wpId)) return true;
  return files.length > 0 && files.every((f) => f === 'tools/ci/e2e-durations.json' || (f.startsWith('ideas/') && f.endsWith(`/${wpId}.md`)));
}

/** Warns about commits that do not belong to the branch's WP (`wpId` from the mq-add subject, else the tip's slug); wip-marker excluded. Without a WP id it falls back to "more than one commit". `filesOf` lists a commit's paths. */
export function multiCommitWarning(branch: string, commits: Commit[], wpId?: string, filesOf: (sha: string) => string[] = () => []): string | undefined {
  const own = commits.filter((c) => c.subject !== 'wip-marker');
  const wp = wpId ?? (commits[0] ? slugTag(commits[0].subject) : undefined);
  const foreign = wp === undefined ? own.slice(1) : own.filter((c) => !belongsToWp(c, wp, filesOf(c.sha)));
  if (foreign.length === 0) return undefined;
  return `mq-add: WARNING ${branch} carries ${foreign.length} commit(s) that do not belong to ${wp ?? 'its first commit'}; extra commits slip into the queue unreviewed:\n${foreign.map((c) => `  ${c.sha.slice(0, 9)} ${c.subject}`).join('\n')}`;
}

/** Path-like tokens of an idea's `## Files` section. */
export function briefPaths(ideaText: string): string[] {
  const m = /^## Files\s*\n([\s\S]*?)(?=^## |(?![\s\S]))/m.exec(ideaText);
  if (!m) return [];
  return (m[1] ?? '').split(/[\s,;()]+/).map((t) => t.replace(/^`+|`+$|[.:]+$/g, '')).filter((t) => t.includes('/') || /\.\w+$/.test(t));
}

/** Changed files outside the brief. Always allowed: tests, ideas, .scratch and the append-only shared files. No brief paths means no check. */
export function outsideBrief(changed: string[], paths: string[]): string[] {
  if (paths.length === 0) return [];
  const free = (f: string): boolean => /^(tests\/|ideas\/|\.scratch\/)|\.test\.ts$|^(docs\/REPO-MAP\.md|CHANGELOG\.md|src\/core\/index\.ts)$/.test(f);
  return changed.filter((f) => !free(f) && !paths.some((p) => f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`) || f.startsWith(`${p.replace(/\.\w+$/, '')}.`)));
}

/** file:line + rule lines of the three cheap timeout guards (no-low-test-timeouts, test-timeout-floor, spawn-timeout-guard) for the changed test files; `read` returns a file's content on the branch. */
export function timeoutGuardRefusals(changed: string[], read: (f: string) => string, globalMs: number): string[] {
  return changed.filter((f) => /\.test\.ts$/.test(f)).flatMap((f) => timeoutGuardViolations(f, read(f), globalMs));
}

export { SOURCE_GUARD_TESTS, TREE_GUARD_TESTS, treeGuardTests } from './mq-add-tree-guards';

/** Every `tests/repo/*idea*.test.ts` in the tree (a hand-picked list missed src-idea-paths and got a branch reverted three times). */
export function listIdeaTests(repo = '.'): string[] {
  const dir = join(repo, 'tests/repo');
  return existsSync(dir) ? readdirSync(dir).filter((n) => /idea.*\.test\.ts$/.test(n)).sort().map((n) => `tests/repo/${n}`) : [];
}

/** The idea tests to run (one vitest call) when any changed path is under ideas/, docs/, tests/e2e/, src/game/ or src/ui/, or is tools/ci/known-red.json, else []. `list` is injectable for tests. */
export function ideaLinkTests(changed: string[], list: () => string[] = () => listIdeaTests()): string[] {
  return changed.some((f) => /^(ideas\/|tests\/e2e\/|docs\/|src\/game\/|src\/ui\/)/.test(f) || f === 'tools/ci/known-red.json') ? list() : [];
}

/** 1-based row of `branch` in the queue text (first TAB field), or 0 when it is not queued. */
export function queuedPosition(queueText: string, branch: string): number {
  const rows = queueText.split('\n').filter((l) => l !== '');
  return rows.findIndex((l) => l.split('\t')[0] === branch) + 1;
}

/** Queue text with the branch's non-fix row rewritten in place as a `--fix` row (subject kept unless one is given) and its 1-based position; undefined when not queued or already a fix row. */
export function upgradeQueuedRow(queueText: string, branch: string, subject: string | undefined): { text: string; pos: number } | undefined {
  const pos = queuedPosition(queueText, branch);
  if (pos === 0) return undefined;
  const lines = queueText.split('\n').filter((l) => l !== '');
  const up = upgradeToFix(lines, branch, subject ?? parseQueueLine(lines[pos - 1] as string).subject);
  return up ? { text: up.map((l) => `${l}\n`).join(''), pos } : undefined;
}

/** The one-line refusal (exit MQ_ADD_ALREADY_QUEUED = 87) when `branch` already has a row in the queue text, else undefined. */
export function alreadyQueuedRefusal(queueText: string, branch: string): string | undefined {
  const pos = queuedPosition(queueText, branch);
  if (pos === 0) return undefined;
  const subject = parseQueueLine(queueText.split('\n').filter((l) => l !== '')[pos - 1] as string).subject;
  return `mq-add: ${branch} is already queued (row ${pos}, subject: ${subject})`;
}

/** Internal exit code of `dup --fix` meaning the queued row was upgraded (mq-add.sh maps it to exit 0). */
export const MQ_ADD_UPGRADED = 100;


/** Other local branches containing each stray sha (best effort; empty on any git failure). */
function sourceBranches(repo: string, branch: string, stray: Commit[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const c of stray) {
    try { m.set(c.sha, git(repo, 'branch', '--format=%(refname:short)', '--contains', c.sha).split('\n').map((l) => l.trim()).filter((b) => b && b !== branch && b !== 'main')); } catch { /* skip */ }
  }
  return m;
}

function git(cwd: string, ...a: string[]): string {
  return execFileSync('git', a, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
}

if (process.argv[1]?.endsWith('mq-add-guard.ts')) {
  const [mode, branch, repo] = process.argv.slice(2);
  try {
    if (mode === 'guard' && branch && repo) {
      if (process.env.MQ_ADD_ALLOW_REVERTED !== '1') {
        const f = revertedFile();
        const refusal = existsSync(f) ? revertedRefusal(repo, branch, readFileSync(f, 'utf8')) : undefined;
        if (refusal) { console.error(refusal); process.exit(MQ_ADD_STRAY_COMMITS); }
      }
      // MQ_ADD_ALLOW_REVERTED=1 is the one deliberate re-entry override: it skips both the recorded-revert and the rolled-back-merge checks.
      const rolledBack = process.env.MQ_ADD_ALLOW_REVERTED === '1' ? undefined : rolledBackRefusal(repo, branch);
      if (rolledBack) { console.error(rolledBack); process.exit(MQ_ADD_ROLLED_BACK_MERGE); }
      // A `--sim dark` claim promises no golden, baseline or SIM_VERSION change (tools/ci/mq-add-sim-dark.ts); MQ_ADD_ALLOW_STRAY does not skip it.
      const tipSubject = git(repo, 'log', '-1', '--format=%s', branch, '--').trim();
      if (isSimDarkClaim(lockRootFor(resolve(git(repo, 'rev-parse', '--git-common-dir').trim())), [branch, slugTag(tipSubject)], Date.now())) {
        const files = git(repo, 'diff', '--name-only', `main...${branch}`, '--').split('\n').filter(Boolean);
        const breaches = simDarkBreaches(files, git(repo, 'diff', `main...${branch}`, '--', 'src/core/version.ts'));
        if (breaches.length > 0) { console.error(simDarkMessage(branch, breaches)); process.exit(MQ_ADD_SIM_DARK_BREACH); }
      }
      if (process.env.MQ_ADD_ALLOW_STRAY === '1') process.exit(0);
      const out = git(repo, 'log', '--no-merges', '--format=%H%x09%s', `main..${branch}`, '--');
      const commits = out.split('\n').filter(Boolean).map((l) => { const [sha = '', ...s] = l.split('\t'); return { sha, subject: s.join('\t') }; });
      const denyFile = process.env.MQ_STALE_ANCESTORS_FILE || join(import.meta.dirname, 'mq-stale-ancestors.txt');
      const stale = staleAncestors(commits, existsSync(denyFile) ? readFileSync(denyFile, 'utf8') : '');
      if (stale.length > 0) { console.error(staleMessage(branch, stale, commits, sourceBranches(repo, branch, stale))); process.exit(MQ_ADD_STRAY_COMMITS); }
      const stray = strayCommits(commits, baseShas(branch, repo));
      if (stray.length > 0) { console.error(strayMessage(branch, stray, commits, sourceBranches(repo, branch, stray))); process.exit(MQ_ADD_STRAY_COMMITS); }
    } else if (mode === 'checks' && branch && repo) {
      if (process.env.MQ_ADD_SKIP_CHECKS === '1') process.exit(0);
      const out = git(repo, 'log', '--no-merges', '--format=%H%x09%s', `main..${branch}`, '--');
      const commits = out.split('\n').filter(Boolean).map((l) => { const [sha = '', ...s] = l.split('\t'); return { sha, subject: s.join('\t') }; });
      const warn = multiCommitWarning(branch, commits, slugTag(process.argv[5] ?? ''), (sha) => git(repo, 'show', '--no-renames', '--name-only', '--format=', sha, '--').split('\n').filter(Boolean));
      if (warn) console.error(warn);
      const changed = git(repo, 'diff', '--name-only', '--diff-filter=d', `main...${branch}`, '--').split('\n').filter(Boolean);
      // The brief is the idea the row subject names (a branch may join several ideas, its newest commit naming only one), else the newest commit's.
      const slug = slugTag(process.argv[5] ?? '') ?? (commits[0] ? slugTag(commits[0].subject) : undefined);
      const rowSubject = process.argv[5] || (commits[0] ? `Merge ${commits[0].subject}` : '');
      const brainstormRefusal = brainstormSubjectRefusal(branch, rowSubject, changed, (s) => spawnSync('git', ['cat-file', '-e', `${branch}:ideas/brainstorm/${s}.md`], { cwd: repo, timeout: 30_000 }).status === 0);
      if (brainstormRefusal) { console.error(brainstormRefusal); process.exit(CHECKS_REFUSED); }
      const idea = slug ? changed.find((f) => /^ideas\/[^/]+\//.test(f) && f.endsWith(`/${slug}.md`)) : undefined;
      if (idea) {
        const text = git(repo, 'show', `${branch}:${idea}`);
        const bad = outsideBrief(changed, briefPaths(text));
        if (bad.length > 0) { console.error(`mq-add: REFUSED ${branch}: files outside the brief (${idea}):\n${bad.map((f) => `  ${f}`).join('\n')}\nSet MQ_ADD_SKIP_CHECKS=1 if intended.`); process.exit(CHECKS_REFUSED); }
      }
      const tests0 = changed.filter((f) => /\.test\.ts$/.test(f));
      if (tests0.length > 0) {
        let ms = 240_000;
        try { ms = Number(/const TEST_TIMEOUT_MS = ([\d_]+);/.exec(git(repo, 'show', `${branch}:vitest.config.ts`))?.[1]?.replaceAll('_', '')) || ms; } catch { /* no config on the branch: default */ }
        const bad = timeoutGuardRefusals(tests0, (f) => git(repo, 'show', `${branch}:${f}`), ms);
        if (bad.length > 0) { console.error(`mq-add: REFUSED ${branch}: cheap test-timeout guards would fail post-merge (tests/repo/no-low-test-timeouts, test-timeout-floor, spawn-timeout-guard):\n${bad.map((b) => `  ${b}`).join('\n')}\nSet MQ_ADD_SKIP_CHECKS=1 if intended.`); process.exit(CHECKS_REFUSED); }
      }
      // eslint and vitest run only in the branch's own worktree (cwd = repo = this checkout).
      if (git(repo, 'rev-parse', '--show-toplevel').trim() === resolve(process.cwd()) && git(repo, 'rev-parse', '--abbrev-ref', 'HEAD').trim() === branch) {
        const ts = changed.filter((f) => /\.(ts|tsx)$/.test(f) && existsSync(join(repo, f)));
        const tests = ts.filter((f) => /\.test\.ts$/.test(f));
        const run = (cmd: string[]): number => spawnSync('corepack', ['pnpm', '-s', 'exec', ...cmd], { cwd: repo, stdio: 'inherit', timeout: 600_000, env: queueTestEnv() }).status ?? 1;
        if (ts.length > 0 && run(['eslint', ...ts]) !== 0) { console.error(`mq-add: REFUSED ${branch}: eslint failed on changed files`); process.exit(CHECKS_REFUSED); }
        if (tests.length > 0 && run(['vitest', 'run', ...tests]) !== 0) { console.error(`mq-add: REFUSED ${branch}: touched tests failed`); process.exit(CHECKS_REFUSED); }
        for (const g of treeGuardTests(changed, (f) => existsSync(join(repo, f)))) {
          if (run(['vitest', 'run', g]) !== 0) { console.error(`mq-add: REFUSED ${branch}: tree guard test failed: ${g}`); process.exit(CHECKS_REFUSED); }
        }
        const ideaRefusal = ideaChecks(branch, changed, realRunners(repo));
        if (ideaRefusal) { console.error(ideaRefusal); process.exit(CHECKS_REFUSED); }
        const links = ideaLinkTests(changed, () => listIdeaTests(repo));
        if (links.length > 0 && run(['vitest', 'run', ...links]) !== 0) { console.error(`mq-add: REFUSED ${branch}: idea-link test failed (one of: ${links.join(', ')})`); process.exit(CHECKS_REFUSED); }
      }
    } else if (mode === 'dup' && branch) {
      const queueFile = process.env.MQ_QUEUE_FILE || join(mqDir(), 'mq.queue');
      const text = existsSync(queueFile) ? readFileSync(queueFile, 'utf8') : '';
      if (process.argv[4] === '--fix') {
        const up = upgradeQueuedRow(text, branch, process.argv[5] || undefined);
        if (up) { writeFileSync(queueFile, up.text); console.log(`mq-add: ${branch} upgraded to --fix (row ${up.pos} of ${up.text.split('\n').filter(Boolean).length}, runs first)`); process.exit(MQ_ADD_UPGRADED); }
      }
      const refusal = alreadyQueuedRefusal(text, branch);
      if (refusal) { console.error(refusal); process.exit(MQ_ADD_ALREADY_QUEUED); }
    } else if (mode === 'row' && branch) {
      const dir = mqDir();
      const queueFile = process.env.MQ_QUEUE_FILE || join(dir, 'mq.queue');
      const queue = readFileSync(queueFile, 'utf8');
      const addedFile = join(dir, 'mq.added');
      const now = Math.floor(Date.now() / 1000);
      const oldest = oldestAdded(queue, existsSync(addedFile) ? readFileSync(addedFile, 'utf8') : '', now);
      appendFileSync(addedFile, `${now}\t${branch}\n`);
      console.log(rowText(queue, ageMinutes(now, oldest)));
    } else {
      console.error('usage: mq-add-guard.ts guard <branch> <repoDir> | row <branch>');
      process.exit(64);
    }
  } catch (e) {
    console.error(`mq-add-guard: ${mode} failed: ${e instanceof Error ? e.message : String(e)}`);
    process.exit(1);
  }
}
