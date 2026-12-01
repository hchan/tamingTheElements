/**
 * Classify (default, dry run) or remove (--apply) linked git worktrees. See worktree-classify.ts for the rules.
 *
 *   pnpm worktree:prune                 dry run: per-worktree plan, planned removals, harvest list
 *   pnpm worktree:prune --classes       counts and GiB per class only
 *   pnpm worktree:prune --apply [--max N] [--salvage] [--min-age MIN]
 *
 * Dirty worktrees are saved first to refs/salvage/<name> (temporary GIT_INDEX_FILE + write-tree/commit-tree/update-ref,
 * never `git stash`). Untracked-only worktrees are salvaged automatically; tracked edits need --salvage. Branch refs of
 * unmerged work always stay; only ancestor-merged branches are deleted (`branch -d`). Never touches ~/claudetmp.
 * `--expire-salvage [days]` (default 14) instead lists refs/salvage older than N days and deletes them only with --apply.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative, resolve } from 'node:path';
import { DEFAULT_SALVAGE_DAYS, expireSalvage } from './worktree-salvage-expire';
import {
  DEFAULT_MIN_AGE_MIN, LARGE_UNTRACKED_BYTES, MB, classify, firstReflogEntryMs, harvestIdeas, lastReflogEntryMs, orphanRemovable,
  queuedBranches, reflogHasNoCommits, splitStatus, totalsByClass, type PruneFacts, type Verdict,
} from './worktree-classify';

export { DEFAULT_MIN_AGE_MIN };

export interface WorktreeEntry {
  path: string;
  branch: string | null;
  locked: boolean;
  lockReason: string;
  prunable: boolean;
  bare: boolean;
  detached: boolean;
}

export interface PruneOptions {
  apply: boolean;
  minAge: number;
  max: number;
  salvage: boolean;
  classes: boolean;
  /** Expire-only mode: refs/salvage older than this many days. */
  expireSalvage?: number;
}

export interface PruneEnv {
  /** Main checkout (cwd for repo-wide git calls). */
  repo: string;
  home: string;
  nowMs: number;
  /** Optional queue.md path (default: <git-common-dir>/tte-gate/coord/queue.md). */
  queueFile?: string;
  log: (s: string) => void;
}

export const DEFAULT_MAX = 25;

/** Parse `git worktree list --porcelain` output. */
export function parseWorktreeList(text: string): WorktreeEntry[] {
  const out: WorktreeEntry[] = [];
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trimEnd()).filter(Boolean);
    const first = lines[0];
    if (first === undefined || !first.startsWith('worktree ')) continue;
    const e: WorktreeEntry = {
      path: first.slice('worktree '.length), branch: null, locked: false, lockReason: '', prunable: false, bare: false, detached: false,
    };
    for (const l of lines.slice(1)) {
      if (l.startsWith('branch ')) e.branch = l.slice('branch '.length).replace(/^refs\/heads\//, '');
      else if (l === 'locked' || l.startsWith('locked ')) { e.locked = true; e.lockReason = l.slice(7); }
      else if (l === 'prunable' || l.startsWith('prunable ')) e.prunable = true;
      else if (l === 'bare') e.bare = true;
      else if (l === 'detached') e.detached = true;
    }
    out.push(e);
  }
  return out;
}

export function parseArgs(argv: string[]): PruneOptions {
  const o: PruneOptions = { apply: false, minAge: DEFAULT_MIN_AGE_MIN, max: DEFAULT_MAX, salvage: false, classes: false };
  const num = (flag: string, s: string | undefined): number => {
    const x = Number(s);
    if (s === undefined || !Number.isFinite(x) || x < 0) throw new Error(`${flag} needs a number >= 0`);
    return x;
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--apply') o.apply = true;
    else if (a === '--salvage') o.salvage = true;
    else if (a === '--classes') o.classes = true;
    else if (a === '--expire-salvage') {
      const nx = argv[i + 1];
      if (nx !== undefined && !nx.startsWith('--')) { o.expireSalvage = num('--expire-salvage', nx); i++; } else o.expireSalvage = DEFAULT_SALVAGE_DAYS;
    } else if (a === '--min-age') o.minAge = num('--min-age', argv[++i]);
    else if (a === '--max') o.max = num('--max', argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  return o;
}

function git(args: string[], cwd: string, env?: NodeJS.ProcessEnv): string {
  return execFileSync('git', args, { encoding: 'utf8', cwd, env: env ?? process.env, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 256 * MB });
}

function tryGit(args: string[], cwd: string): string | null {
  try { return git(args, cwd); } catch { return null; }
}

function gitDirOf(wt: string): string | null {
  try {
    const m = /^gitdir:\s*(.+)$/m.exec(readFileSync(join(wt, '.git'), 'utf8'));
    return m?.[1] === undefined ? null : resolve(wt, m[1].trim());
  } catch { return null; }
}

function pidAlive(reason: string): boolean {
  const m = /pid[ =:]*(\d+)/i.exec(reason);
  if (m?.[1] === undefined) return false;
  try { process.kill(Number(m[1]), 0); return true; } catch (e) { return (e as NodeJS.ErrnoException).code === 'EPERM'; }
}

function underPath(text: string, p: string): boolean {
  for (let i = text.indexOf(p); i >= 0; i = text.indexOf(p, i + 1)) {
    const c = text[i + p.length];
    if (c === undefined || c === '/' || c === ' ' || c === '\n' || c === ':') return true;
  }
  return false;
}

/** One lsof + ps snapshot: the cwd of every process and every command line. */
function busySnapshot(): string {
  let s = '';
  try { s += execFileSync('lsof', ['-a', '-d', 'cwd', '-Fn'], { encoding: 'utf8', maxBuffer: 64 * MB, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { s += String((e as { stdout?: string }).stdout ?? ''); }
  try { s += execFileSync('ps', ['-axo', 'args'], { encoding: 'utf8', maxBuffer: 64 * MB }); } catch { /* none */ }
  return s;
}

function newerFile(wt: string, minutes: number): boolean {
  try {
    const out = execFileSync('find', [wt, '(', '-name', 'node_modules', '-o', '-name', '.git', ')', '-prune', '-o', '-type', 'f', '-mmin', `-${String(Math.max(1, Math.ceil(minutes)))}`, '-print', '-quit'], {
      encoding: 'utf8', maxBuffer: 8 * MB, stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out.trim() !== '';
  } catch { return false; }
}

function claimsFor(common: string): { slug: string; worktree: string }[] {
  const dir = join(common, 'tte-locks', 'claims');
  const out: { slug: string; worktree: string }[] = [];
  try {
    for (const f of readdirSync(dir)) {
      try {
        const j = JSON.parse(readFileSync(join(dir, f), 'utf8')) as { slug?: string; worktree?: string };
        out.push({ slug: j.slug ?? '', worktree: j.worktree ?? '' });
      } catch { /* skip */ }
    }
  } catch { /* none */ }
  return out;
}

function untrackedSizes(wt: string, paths: readonly string[]): { small: string[]; large: string[] } {
  const small: string[] = [];
  const large: string[] = [];
  const all = (tryGit(['ls-files', '-o', '--exclude-standard'], wt) ?? '').split('\n').filter(Boolean);
  for (const p of all.length > 0 ? all : [...paths]) {
    try { (statSync(join(wt, p)).size > LARGE_UNTRACKED_BYTES ? large : small).push(p); } catch { /* vanished */ }
  }
  return { small, large };
}

interface Row { minAge: number; e: WorktreeEntry; facts: PruneFacts; verdict: Verdict; changed: string[]; small: string[]; gib: number }

function duGib(p: string): number {
  try {
    const kb = Number(execFileSync('du', ['-sk', p], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\t')[0]);
    return Number.isFinite(kb) ? kb / 1024 / 1024 : 0;
  } catch { return 0; }
}

function gather(e: WorktreeEntry, env: PruneEnv, opt: PruneOptions, ctx: { snapshot: string; queued: Set<string>; claims: { slug: string; worktree: string }[]; mainSubjects: Set<string> }): Row {
  const gd = gitDirOf(e.path);
  const reflog = gd === null ? '' : (() => { try { return readFileSync(join(gd, 'logs', 'HEAD'), 'utf8'); } catch { return ''; } })();
  const branch = e.branch ?? '';
  let merged = false;
  try { execFileSync('git', ['merge-base', '--is-ancestor', branch, 'main'], { cwd: env.repo, stdio: 'ignore' }); merged = true; } catch { merged = false; }
  const ahead = Number((tryGit(['rev-list', '--count', `main..${branch}`], env.repo) ?? '0').trim()) || 0;
  const st = splitStatus(tryGit(['status', '--porcelain', '--untracked-files=all'], e.path) ?? '');
  const sizes = untrackedSizes(e.path, st.untracked);
  const subject = (tryGit(['log', '-1', '--format=%s', branch], env.repo) ?? '').trim();
  const facts: PruneFacts = {
    path: e.path, protectPath: relative(env.repo, e.path), branch: e.branch, detached: e.detached, locked: e.locked, lockPidAlive: e.locked && pidAlive(e.lockReason),
    merged, ahead, zeroCommit: merged && reflogHasNoCommits(reflog),
    subjectOnMain: !merged && subject !== '' && ctx.mainSubjects.has(subject),
    trackedEdits: st.tracked.length, untracked: st.untracked.length, largeUntracked: sizes.large.length,
    busy: underPath(ctx.snapshot, e.path), reflogMs: lastReflogEntryMs(reflog), createdMs: firstReflogEntryMs(reflog),
    recentFile: newerFile(e.path, opt.minAge), lockFreshFile: e.locked ? newerFile(e.path, 30) : false,
    queued: e.branch !== null && ctx.queued.has(e.branch),
    claimed: ctx.claims.some((c) => c.worktree === e.path || (c.slug !== '' && (basename(e.path) === c.slug || branch === c.slug))),
    underClaudetmp: resolve(e.path).startsWith(join(env.home, 'claudetmp') + '/'),
  };
  return { minAge: opt.minAge, e, facts, verdict: classify(facts, env.nowMs, opt.minAge, opt.salvage), changed: [...st.tracked, ...st.untracked], small: sizes.small, gib: 0 };
}

/** Save a worktree's uncommitted work to refs/salvage/<name>. Returns the ref, or throws when the check fails. */
export function salvageWorktree(e: WorktreeEntry, small: readonly string[], repo: string): string {
  const gd = gitDirOf(e.path);
  if (gd === null) throw new Error(`no gitdir for ${e.path}`);
  const name = basename(e.path);
  const ref = `refs/salvage/${name}`;
  const index = join(gd, 'salvage-index');
  // commit-tree needs an identity; hosts without user.name/user.email (the PC gate) failed the salvage and kept the worktree.
  const env = {
    ...process.env, GIT_INDEX_FILE: index,
    GIT_AUTHOR_NAME: process.env.GIT_AUTHOR_NAME ?? 'tte-salvage', GIT_AUTHOR_EMAIL: process.env.GIT_AUTHOR_EMAIL ?? 'tte-salvage@localhost',
    GIT_COMMITTER_NAME: process.env.GIT_COMMITTER_NAME ?? 'tte-salvage', GIT_COMMITTER_EMAIL: process.env.GIT_COMMITTER_EMAIL ?? 'tte-salvage@localhost',
  };
  const run = (args: string[], input?: string): string =>
    execFileSync('git', args, { cwd: e.path, env, encoding: 'utf8', input, maxBuffer: 256 * MB, stdio: ['pipe', 'pipe', 'pipe'] });
  try {
    run(['read-tree', 'HEAD']);
    run(['add', '-u']);
    if (small.length > 0) run(['add', '--pathspec-from-file=-', '--pathspec-file-nul'], small.join('\0') + '\0');
    const scratch = (tryGit(['ls-files', '-o', '-i', '--exclude-standard', '--', '.scratch'], e.path) ?? '').split('\n')
      .filter((p) => p.endsWith('.md')).filter((p) => { try { return statSync(join(e.path, p)).size <= MB; } catch { return false; } });
    if (scratch.length > 0) run(['add', '-f', '--pathspec-from-file=-', '--pathspec-file-nul'], scratch.join('\0') + '\0');
    const tree = run(['write-tree']).trim();
    const head = git(['rev-parse', 'HEAD'], e.path).trim();
    const commit = run(['commit-tree', tree, '-p', head, '-m', `salvage ${name}: ${String(small.length)} untracked files`]).trim();
    git(['update-ref', ref, commit], repo);
    const want = git(['diff-tree', '-r', '--name-only', '--no-commit-id', head, commit], repo).split('\n').filter(Boolean).length;
    if (git(['rev-parse', '--verify', ref], repo).trim() !== commit || want === 0) throw new Error(`salvage check failed for ${name}`);
  } finally {
    try { execFileSync('rm', ['-f', index]); } catch { /* ignore */ }
  }
  return ref;
}

function listedAfter(path: string, repo: string): boolean {
  return parseWorktreeList(git(['worktree', 'list', '--porcelain'], repo)).some((x) => x.path === path);
}

/** Remove one worktree after its verdict says so. Returns a one-line outcome. */
function removeOne(r: Row, env: PruneEnv): string {
  const { e, verdict } = r;
  // Re-check right before removal: the scan may be minutes old and the builder may have just started.
  const gd = gitDirOf(e.path);
  let log = '';
  try { log = gd === null ? '' : readFileSync(join(gd, 'logs', 'HEAD'), 'utf8'); } catch { /* none */ }
  const created = firstReflogEntryMs(log);
  const last = lastReflogEntryMs(log);
  const now = Math.max(env.nowMs, Date.now());
  if (r.minAge > 0 && ((created !== null && now - created < r.minAge * 60_000) || (last !== null && now - last < r.minAge * 60_000) || newerFile(e.path, r.minAge))) {
    return `skipped ${e.path}: became young before removal`;
  }
  if (verdict.needsSalvage) salvageWorktree(e, r.small, env.repo);
  if (verdict.needsUnlock) git(['worktree', 'unlock', e.path], env.repo);
  execFileSync('nice', ['-n', '10', 'git', 'worktree', 'remove', '--force', e.path], { cwd: env.repo, stdio: ['ignore', 'pipe', 'pipe'] });
  // git leaves ignored leftovers (node_modules, dist) behind on some failures; the worktree is unregistered and saved by now.
  if (existsSync(e.path) && !listedAfter(e.path, env.repo)) rmSync(e.path, { recursive: true, force: true });
  const b = e.branch ?? '';
  if (r.facts.merged) {
    try { git(['branch', '-d', b], env.repo); return `removed ${e.path}; deleted merged branch ${b}`; } catch { return `removed ${e.path}; branch ${b} kept (branch -d refused)`; }
  }
  return `removed ${e.path}; kept branch ${b} (${String(r.facts.ahead)} ahead)`;
}

/** Unregistered dirs under .claude/worktrees: remove only when young-guard passes and nothing but regenerable entries remain. */
function orphans(repo: string, listed: ReadonlySet<string>, o: { apply: boolean; minAge: number; nowMs: number }, log: (s: string) => void): void {
  const dir = join(repo, '.claude', 'worktrees');
  if (!existsSync(dir)) return;
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (listed.has(p)) continue;
    try {
      if (!statSync(p).isDirectory()) continue;
      const entries = readdirSync(p);
      if (Math.max(o.nowMs, Date.now()) - statSync(p).mtimeMs < o.minAge * 60_000 || newerFile(p, o.minAge)) { log(`keep orphan ${p}: young`); continue; }
      if (!orphanRemovable(entries)) { log(`keep orphan ${p}: has content (${entries.filter((x) => !orphanRemovable([x])).slice(0, 3).join(', ')})`); continue; }
      const gd = gitDirOf(p);
      if (gd !== null && existsSync(gd)) { log(`keep orphan ${p}: gitdir still exists, run git worktree repair ${p}`); continue; }
      log(`${o.apply ? 'remove' : 'would remove'} orphan ${p}`);
      if (o.apply) rmSync(p, { recursive: true, force: true });
    } catch { /* ignore */ }
  }
}

/** Idea files not on main that live in salvage refs (the coordinator files them in one commit). */
function harvestFromRefs(repo: string): string[] {
  const out: string[] = [];
  const refs = (tryGit(['for-each-ref', '--format=%(refname)', 'refs/salvage/'], repo) ?? '').split('\n').filter(Boolean);
  for (const ref of refs) {
    const files = (tryGit(['diff-tree', '-r', '--name-only', '--no-commit-id', '--diff-filter=AM', `${ref}^`, ref, '--', 'ideas'], repo) ?? '').split('\n').filter(Boolean);
    for (const f of harvestIdeas(files, (p) => tryGit(['cat-file', '-e', `main:${p}`], repo) !== null)) out.push(`${ref}:${f}`);
  }
  return out;
}

export function run(opt: PruneOptions, env: PruneEnv): { rows: Row[]; removed: string[] } {
  const { log } = env;
  if (opt.expireSalvage !== undefined) {
    expireSalvage(env.repo, opt.expireSalvage, env.nowMs, opt.apply, log);
    return { rows: [], removed: [] };
  }
  const list = parseWorktreeList(git(['worktree', 'list', '--porcelain'], env.repo));
  const common = resolve(env.repo, git(['rev-parse', '--git-common-dir'], env.repo).trim());
  const queueFile = env.queueFile ?? join(common, 'tte-gate', 'coord', 'queue.md');
  let queueText = '';
  try { queueText = readFileSync(queueFile, 'utf8'); } catch { /* none */ }
  const ctx = {
    snapshot: busySnapshot(), queued: queuedBranches(queueText), claims: claimsFor(common),
    mainSubjects: new Set((tryGit(['log', '--format=%s', 'main'], env.repo) ?? '').split('\n')),
  };
  const mainPath = list[0]?.path;
  const rows = list.filter((e) => e.path !== mainPath && !e.bare && !e.prunable).map((e) => gather(e, env, opt, ctx));
  for (const r of rows) r.gib = duGib(r.e.path);
  const totals = totalsByClass(rows);
  log('class  n  removable  GiB');
  for (const [c, t] of Object.entries(totals).sort()) log(`${c.padEnd(4)} ${String(t.n).padStart(4)} ${String(t.removable).padStart(4)} ${t.gib.toFixed(1).padStart(8)}`);
  const removable = rows.filter((r) => r.verdict.action === 'remove');
  log(`total ${String(rows.length)} worktrees; removable ${String(removable.length)} (${removable.reduce((s, r) => s + r.gib, 0).toFixed(1)} GiB)`);
  const removed: string[] = [];
  if (!opt.classes) {
    const planned = removable.slice(0, opt.max);
    for (const r of rows) if (r.verdict.action === 'keep') log(`keep ${r.verdict.cls} ${r.e.path} [${r.e.branch ?? ''}] ${r.verdict.reason}`);
    for (const r of planned) log(`${opt.apply ? 'remove' : 'would remove'} ${r.verdict.cls} ${r.e.path} [${r.e.branch ?? ''}] ${r.verdict.reason} ${r.gib.toFixed(2)} GiB`);
    if (removable.length > planned.length) log(`${String(removable.length - planned.length)} more removable beyond --max ${String(opt.max)}`);
    const ideas = rows.flatMap((r) => r.verdict.action === 'remove' ? harvestIdeas(r.changed, (p) => tryGit(['cat-file', '-e', `main:${p}`], env.repo) !== null).map((f) => `${r.e.path}:${f}`) : []);
    for (const i of ideas) log(`harvest (idea not on main): ${i}`);
    if (opt.apply) {
      for (const r of planned) {
        try { const m = removeOne(r, env); removed.push(m); log(m); } catch (err) { log(`FAILED ${r.e.path}: ${(err as Error).message.split('\n')[0] ?? ''}`); }
      }
      git(['worktree', 'prune'], env.repo);
      for (const h of harvestFromRefs(env.repo)) log(`harvest from salvage ref: ${h}`);
    }
    orphans(env.repo, new Set(list.map((e) => e.path)), { apply: opt.apply, minAge: opt.minAge, nowMs: env.nowMs }, log);
    if (!opt.apply) log('dry run; pass --apply to remove (at most --max per run)');
  }
  return { rows, removed };
}

function main(): void {
  const opt = parseArgs(process.argv.slice(2));
  const list = parseWorktreeList(git(['worktree', 'list', '--porcelain'], process.cwd()));
  const repo = list[0]?.path ?? process.cwd();
  run(opt, { repo, home: homedir(), nowMs: Date.now(), log: (s) => { console.log(s); } });
}

if (process.argv[1] !== undefined && /worktree-prune\.ts$/.test(process.argv[1])) main();
