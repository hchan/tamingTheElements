/**
 * `pnpm pool:check <slug> [--files a,b] [--shared a,b] [--sim yes|no] [--probe sym,sym] [--claim [--no-wait] [--launched]] [--force] [--locks]`
 * `--launched` (with `--claim`): the builder is already running, so launch pacing is skipped (warning printed) and the claim is always recorded; 11/12/23 refusals still hold.
 * `--claim` (waits by default; `--wait` is accepted, `--no-wait` opts out: under pacing it records the claim anyway (the builder is already running) and still returns 19): on exit 19 (launch pacing) sleeps until the printed retry time (cap 10 min in total, heartbeat every 30 s, pool-claim-wait.ts), then retries the claim; past the cap it exits 19 as before.
 * `--claim-batch slug1,slug2,...`: coordinator claim before launching N builders (pool-claim-batch.ts): launch pacing once for the batch (exit 19 claims nothing), then every slug is claimed on its own (`--claim --no-wait --launched`), so a refused slug (11/12/13...) never drops the others; one JSON line per slug plus a summary line; exit 0 only when all were recorded, else the first refusal's code; empty list is a no-op.
 * `--scaffold-idea "<title>"` (with `--claim`): when exit 13 would follow, writes ideas/brainstorm/<slug>.md (status: idea; never overwrites; pool-scaffold-idea.ts), prints its path to stderr and claims on.
 * `--files` is optional (owner, 2026-11-29): the claim locks only the shared-file list and the single sim slot; a non-sim, non-shared brief records just its slug claim. Every refusal names which protection caused it (shared file X held by Y, or sim slot held by Y).
 * `--release-abandoned [--yes]`: dry run (apply with --yes) of coord:show's abandoned claims that are 60+ min old and whose idea is done or worktree idle (pool-release-abandoned.ts).
 * `--release-stale`: removes the claims `--next` lists as stale (splitStaleClaims rules), one `released stale claim` line each; `--next` does it automatically.
 * `--release <slug>`: drops every claim held by the slug (exit 0), or exits 2 with a message when it holds none.
 * `--disk [--want N]`: free-disk floor for multi-agent launches (pool-disk.ts); exit 15 below 20 GB free (launch at most one), else 0.
 * `--battery`: battery floor (pool-battery.ts); exit 18 at or below 20% on any power source, else 0. `--claim` refuses with the same exit 18 before writing a claim.
 * `--next` also prints `parallel cap: N` (independent shared-file groups among the shown candidates; pool-parallel-cap.ts).
 * `--next`: slug of the first ready.md entry that is not done and not blocked (exit 0); else `candidate <slug> [sim|art|epic|small]` lines for launchable brainstorm ideas (done, ghost and sim-blocked ones skipped) (exit 0); else `none` (exit 1). `--report`: last-24 h pool log summary (see pool-check-next.ts).
 * Pre-launch check for an agent-pool brief. Opt-in: without `.claude/agent-pool.on` (cwd or main checkout) it is a no-op, exit 0.
 * Exit codes: 0 launchable, 10 already done (ideas/done file, Merge commit for the slug, a probe symbol found by git log -S, or with --claim/--next an idea file saying done or whose H1 title equals a commit subject on main),
 * 25 `--claim` from a clean worktree whose HEAD is a strict ancestor of main and more than the merge queue's MAX_BASE_BEHIND first-parent commits behind it (prints `git reset --hard main`; with own commits or edits it only warns; pool-stale-base.ts),
 * 23 `--claim --files <glob,...>` overlaps another live claim's files/globs (holder named; claims without --files never overlap),
 * 11 a shared file is claimed by another slug, 12 the single `sim` claim is held (src/core, goldens, baselines, or `--sim yes`),
 * 13 `--claim` with no ideas/{brainstorm,in-progress}/<slug>.md on main or in the claiming worktree (ghost claim; a done file only on the caller's own branch/worktree counts as present, a done file on main stays exit 10), 14 `--claim` of an idea whose Sim-blocked section says yes
 * (or a sim brief) while the sim hold is on, 20 the idea's `blocked-by` names an idea not yet done on main (pool-check-deps.ts), 19 `--claim` refused by launch pacing (another builder's claim under 5 min old, or two other claims already in the last 10 min; at load1 under 20: 30 s and 5 claims; see pacingVerdict), 16 `--sim no --claim` whose `--files` are under src/core, goldens, baselines or sim fixtures, 2 usage. `--claim` records claims (<git common dir>/tte-locks/claims/<name>.json); merge:queue releases them; claims older
 * than 6 h are stale and ignored. `--force` skips the done check only. Prints one JSON line. Read-only unless `--claim`.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { parseBatchSlugs, runClaimBatch } from './pool-claim-batch';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { abandonedClaims, coordDir, nightlyLine, parseLive, parseReady, readCoord } from './coord-state';
import { releaseAbandonedLine, releaseVerdicts, worktreeActivity } from './pool-release-abandoned';
import { EXIT_BATTERY_LOW, batteryPct, batteryVerdict } from './pool-battery';
import { EXIT_STALE_WORKTREE_BASE, staleBaseVerdict } from './pool-stale-base';
import { EXIT_DISK_LOW, diskVerdict, freeGb, parseWant } from './pool-disk';
import { isValidSlug, scaffoldIdea } from './pool-scaffold-idea';
import { localDate } from './local-date';
import { claimWithWait, HEARTBEAT_MS, randomJitterMs, WAIT_CAP_MS } from './pool-claim-wait';
import { ClaimLockBusyError, EXIT_CLAIM_LOCK_BUSY, withClaimLock } from './pool-claim-lock';
export { EXIT_CLAIM_LOCK_BUSY } from './pool-claim-lock';
import { lockRootFor } from './merge-queue-pure';
import { cacheFile, readCache } from './pc-probe';
import { inferSim } from './pool-check-sim';
import { mainIdeaLookup } from './pool-main-ideas';
import { isOpenParent } from './pool-open-parent';
import { frozenPath } from './pool-frozen';
import { EXIT_BLOCKED_BY, blockedByReason, blockedByValue, blockerDeps, progressBlocked, unmergedDeps } from './pool-check-deps';
import { withLogGrepCache } from './pool-git-cache';
import { type Git, directCommitDone, isFilingSubject, queuedDoneChecker } from './pool-done';
export { type Git, directCommitDone, isFilingSubject, queuedDoneReason } from './pool-done';
import { EXIT_GATE_RUNNING, runningGateReason, runningGates } from './pool-check-running-gate';
import { EXIT_PACING, heldByWorktree, pacingVerdict, recentOwnClaim } from './pool-pacing';
export { EXIT_PACING, PACING_GAP_LOW_LOAD_MS, PACING_GAP_MS, PACING_LOW_LOAD, PACING_MAX_IN_WINDOW, PACING_MAX_IN_WINDOW_LOW_LOAD, PACING_WINDOW_MS, pacingVerdict } from './pool-pacing';
import { parallelCap, parallelCapLine } from './pool-parallel-cap';
import { untestedSkipSlugs } from './pool-untested';
import { hasOwnOpenIdea, orderNextLines, staleIdeasLine, staleFixLine, heldDoneLine, REASON_SLICES_DONE, REASON_STATUS_DONE, type SimFlag, allFilesTouchedSince, blockerKind, type BlockerKind, classifyIdea, finishedReason, isGatedFinish, isSimBlocked, dryReport, hiddenLine, hasSimYes, isClaudeOnly, inflightLines, simMismatch, splitStaleClaims, type StaleClaimProbe, blockerLines, type IdeaClass, hasDoneTwin, hasOpenSlice, launchableIdeas, partitionNext, simHoldActive, simHoldFor, greenGateLiftsNotPushed, pickNext, poolReport, readPoolLog, readTsTree, untestedLines, untestedModules } from './pool-check-next';

export const EXIT_DONE = 10;
export const EXIT_SHARED_BUSY = 11;
export const EXIT_SIM_BUSY = 12;
export const EXIT_NO_IDEA = 13;
export const EXIT_SIM_BLOCKED = 14;
/** 15 is taken by `--disk`; 18 by the battery floor (pool-battery.ts; 14 was already EXIT_SIM_BLOCKED). */
export const EXIT_SIM_NO_LIE = 16;
/** `--claim` on an owner/soak/verify-only gated idea (not done: it waits for something). */
export const EXIT_GATED = 17;
/** `--claim --files` whose globs overlap another live claim's recorded `--files` (names the holder; 20-22 and 24 are taken). */
export const EXIT_FILES_OVERLAP = 23;
export const CLAIM_STALE_MS = 6 * 3600_000;
/** Wall-clock limit for the single sim claim; past it coord:show flags the claim and exit 12 says so. */
export const SIM_CLAIM_MAX_MS = 2 * 3600_000;
export const claimAgeText = (ms: number): string => `${String(Math.floor(ms / 3600_000))}h${String(Math.floor(ms / 60_000) % 60).padStart(2, '0')}m`;
export const POOL_FLAG = '.claude/agent-pool.on';
/** Files only one builder may edit at a time. */
export const SHARED_FILES: readonly string[] = [
  'package.json', 'pnpm-lock.yaml', 'src/core/index.ts', 'docs/REPO-MAP.md', 'docs/TESTING.md', 'ideas/README.md',
  'tools/ci/offload-routes.json', 'tools/ci/known-red.json', 'src/game/assets/manifest.generated.json',
];
const SIM_RE = [/^src\/core\//, /^tests\/fixtures\/(replays|balance)\//, /(golden|baseline)/i, /(^|\/)version\.ts$/];

export interface Claim { slug: string; worktree: string; since: number; key?: string }
export interface Brief { slug: string; files: string[]; shared: string[]; sim: boolean }

export const isSimBrief = (b: { files: readonly string[]; sim: boolean }): boolean => b.sim || b.files.some((f) => SIM_RE.some((r) => r.test(f.replace(/^\.\//, ''))));
const claimName = (key: string): string => key.replace(/[^\w.-]/g, '_');
const claimsDir = (root: string): string => join(root, 'claims');

const warnedCorrupt = new Set<string>();
/** A corrupt claim file counts as HELD (safe direction): key from the file name when it names a shared file or `sim`, since from the file mtime. */
function corruptClaim(file: string, mtimeMs: number): Claim & { key: string } {
  const base = file.replace(/\.json$/, '');
  const key = [...SHARED_FILES, 'sim'].find((k) => claimName(k) === base) ?? base;
  return { key, slug: `corrupt:${base}`, worktree: '', since: mtimeMs };
}

export function readClaims(root: string, now: number): Map<string, Claim> {
  const out = new Map<string, Claim>();
  const dir = claimsDir(root);
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    let c: (Claim & { key: string }) | undefined;
    try {
      const parsed = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Partial<Claim>;
      if (typeof parsed.key === 'string' && typeof parsed.slug === 'string' && Number.isFinite(parsed.since)) c = parsed as Claim & { key: string };
    } catch { /* corrupt: handled below */ }
    if (!c) {
      if (!warnedCorrupt.has(f)) { warnedCorrupt.add(f); console.error(`pool-check: corrupt claim file ${f} in ${dir}; treating it as held`); }
      c = corruptClaim(f, statSync(join(dir, f)).mtimeMs);
    }
    if (now - c.since <= CLAIM_STALE_MS) out.set(c.key, c);
    else rmSync(join(dir, f), { force: true });
  }
  return out;
}

/** Keys a brief needs: its shared files (explicit plus any SHARED_FILES in `files`) and `sim`. */
export function neededKeys(b: Brief): string[] {
  const shared = new Set([...b.shared, ...b.files.filter((f) => SHARED_FILES.includes(f))]);
  return [...shared, ...(isSimBrief(b) ? ['sim'] : [])];
}

/** Pure: exit code for the lock rules (0 free, 11 shared busy, 12 sim busy). Own claims never block. */
export function lockVerdict(b: Brief, claims: ReadonlyMap<string, Claim>, now?: number): { code: number; busy?: string } {
  let busy: string | undefined;
  for (const k of neededKeys(b)) {
    const c = claims.get(k);
    if (!c || c.slug === b.slug) continue;
    if (k === 'sim') {
      const age = now === undefined ? undefined : now - c.since;
      const tail = age === undefined ? '' : ` for ${claimAgeText(age)}${age > SIM_CLAIM_MAX_MS ? ` (over the ${claimAgeText(SIM_CLAIM_MAX_MS)} limit)` : ''}`;
      return { code: EXIT_SIM_BUSY, busy: `sim slot held by ${c.slug}${tail}` };
    }
    busy ??= `shared file ${k} held by ${c.slug}`;
  }
  return busy ? { code: EXIT_SHARED_BUSY, busy } : { code: 0 };
}

const briefsDir = (root: string): string => join(root, 'briefs');
const normFile = (f: string): string => f.replace(/^\.\//, '');

const hasGlob = (f: string): boolean => /[*?]/.test(f);
const globRe = (g: string): RegExp => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '@@GS@@').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/@@GS@@/g, '(?:.*/)?')}$`);
const literalPrefix = (g: string): string => g.slice(0, g.search(/[*?]/));
/** Pure: do two file paths or globs (`*`, `**`, `?`) cover a common path? Glob pairs are compared by literal prefix (conservative). */
export function filesOverlap(a: string, b: string): boolean {
  const x = normFile(a);
  const y = normFile(b);
  if (x === y) return true;
  if (!hasGlob(x) && !hasGlob(y)) return false;
  if (hasGlob(x) && globRe(x).test(y)) return true;
  if (hasGlob(y) && globRe(y).test(x)) return true;
  if (hasGlob(x) && hasGlob(y)) { const px = literalPrefix(x); const py = literalPrefix(y); return px.startsWith(py) || py.startsWith(px); }
  return false;
}

/** Pure: one line per other live claim whose recorded files/globs overlap `b.files` (exit 23); empty without --files. */
export function overlapHolders(b: Brief, others: readonly { slug: string; files: readonly string[]; since: number }[], now: number): string[] {
  const out: string[] = [];
  for (const o of others) {
    if (o.slug === b.slug || now - o.since > CLAIM_STALE_MS) continue;
    const hit = b.files.filter((f) => o.files.some((g) => filesOverlap(f, g)));
    if (hit.length) out.push(`files overlap with running claim ${o.slug}: ${hit.map(normFile).join(', ')}`);
  }
  return out;
}

/** File lists of the claims written by `writeClaims` (one record per slug, kept apart from the lock keys). */
export function readBriefFiles(root: string): { slug: string; files: string[]; since: number }[] {
  const dir = briefsDir(root);
  if (!existsSync(dir)) return [];
  const out: { slug: string; files: string[]; since: number }[] = [];
  for (const f of readdirSync(dir)) {
    try {
      const r = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Partial<{ slug: unknown; files: unknown; since: unknown }> | null;
      if (r && typeof r.slug === 'string' && Array.isArray(r.files) && r.files.every((x) => typeof x === 'string') && typeof r.since === 'number' && Number.isFinite(r.since)) {
        out.push({ slug: r.slug, files: r.files as string[], since: r.since });
      }
    } catch { /* ignore */ }
  }
  return out;
}

export function writeClaims(root: string, b: Brief, worktree: string, now: number): void {
  mkdirSync(claimsDir(root), { recursive: true });
  if (b.files.length) {
    mkdirSync(briefsDir(root), { recursive: true });
    writeFileSync(join(briefsDir(root), `${claimName(b.slug)}.json`), JSON.stringify({ slug: b.slug, files: b.files, since: now }));
  }
  // Every claim records the slug itself (key `slug:<slug>`): it never blocks anyone, but --next and coord:show see the builder.
  for (const k of [`slug:${b.slug}`, ...neededKeys(b)]) {
    writeFileSync(join(claimsDir(root), `${claimName(k)}.json`), JSON.stringify({ key: k, slug: b.slug, worktree, since: now }));
  }
}

/** Releases every claim held by `slug` (a branch name with a `wt-` prefix matches too). Used by merge:queue. */
export function releaseClaims(root: string, slug: string): number {
  const dir = claimsDir(root);
  let n = 0;
  rmSync(join(briefsDir(root), `${claimName(slug.replace(/^wt-/, ''))}.json`), { force: true });
  if (!existsSync(dir)) return n;
  for (const f of readdirSync(dir)) {
    try {
      const c = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Claim;
      if (c.slug === slug || `wt-${c.slug}` === slug) { rmSync(join(dir, f), { force: true }); n++; }
    } catch { /* ignore */ }
  }
  return n;
}

/** Drops claims whose slug already merged to main (`isMerged`), so they stop holding shared files or the sim slot. Returns the slugs released. */
export function releaseMergedClaims(root: string, isMerged: (slug: string) => boolean, now: number = Date.now()): string[] {
  const out: string[] = [];
  for (const slug of new Set([...readClaims(root, now).values()].map((c) => c.slug))) {
    if (isMerged(slug)) { releaseClaims(root, slug); out.push(slug); }
  }
  return out;
}

/** Removes the claims `splitStaleClaims` calls stale (same rules); returns one `released stale claim <slug>: <reason>` line each. */
export const staleProbe = (common: string, gitRaw: (a: string[]) => string): StaleClaimProbe => ({
  exists: existsSync,
  mainCheckout: resolve(common, '..'),
  mergedIntoMain: (wt) => { try { gitRaw(['-C', wt, 'merge-base', '--is-ancestor', 'HEAD', 'main']); return true; } catch { return false; } },
});

export function releaseStaleClaims(root: string, probe: StaleClaimProbe, now: number = Date.now()): string[] {
  const { stale } = splitStaleClaims(readClaims(root, now), probe, now);
  return stale.map((s) => { releaseClaims(root, s.slug); return `released stale claim ${s.slug}: ${s.reason}`; });
}

/** True when main has a `Merge ... (<slug>)` commit. */
export function mergedOnMain(slug: string, gitFn: Git): boolean {
  try {
    return gitFn(['log', '--format=%s', '-50', '--fixed-strings', `--grep=(${slug})`, 'main']).split('\n').some((l) => /\bMerge /.test(l) && l.trimEnd().endsWith(`(${slug})`));
  } catch { return false; } // no main branch (fresh repo): nothing merged
}

/** Front matter `status: done` on a file still under ideas/brainstorm or ideas/in-progress: done, but filed in the wrong place. */
export function staleLocation(slug: string, read?: (rel: string) => string | undefined): string | undefined {
  if (!read) return undefined;
  for (const d of ['ideas/brainstorm', 'ideas/in-progress']) {
    const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(read(`${d}/${slug}.md`) ?? '')?.[1];
    if (fm && /^status:\s*done\b/m.test(fm)) return `stale location, move to ideas/done (status: done in ${d}/${slug}.md)`;
  }
  return undefined;
}

/** Pure-ish done check through an injected git runner and fs probe. Returns the reason, or undefined when not done. */
export function doneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined): string | undefined {
  if (exists(`ideas/done/${slug}.md`)) return 'ideas/done file exists';
  const stale = staleLocation(slug, read);
  if (stale) return stale;
  const endsWithSlug = (l: string): boolean => l.trimEnd().endsWith(`(${slug})`);
  const merges = git(['log', '--oneline', '-20', `--grep=${slug}`, 'main']).split('\n').filter((l) => /\bMerge /.test(l) && endsWithSlug(l) && !isFilingSubject(l));
  // A merge that only recorded findings leaves the idea in brainstorm: not done (only ideas/done or an implementing merge counts).
  if (merges.length && !exists(`ideas/brainstorm/${slug}.md`) && !exists(`ideas/in-progress/${slug}.md`)) return `merge on main (shipped): ${merges[0]}`;
  for (const s of probes.slice(0, 3)) if (git(['log', '--oneline', '-1', '-S', s, 'main']).trim()) return `probe symbol in history: ${s}`;
  return undefined;
}

/**
 * Merged-but-unmoved: an implementing merge `(<slug>)` anywhere in main's history (not just the recent window) while the idea file is still in
 * brainstorm. `--next` hides and flags it. An open Progress slice means the merge was an audit, not completion. Returns the merge line.
 */
export function mergedUnmoved(slug: string, text: string, git: Git): string | undefined {
  if (hasOpenSlice(text)) return undefined;
  return git(['log', '--oneline', `--grep=${slug}`, 'main']).split('\n')
    .find((l) => /\bMerge /.test(l) && l.trimEnd().endsWith(`(${slug})`) && !isFilingSubject(l) && !/\bMerge (?:File|Add idea|Close) /.test(l));
}

/**
 * `--next` ready.md path: done, or merged-but-unmoved. doneReason alone treats an implementing merge as not done while the idea file is still in
 * brainstorm (so filing merges do not count), which let a merged slug (cpu-slot-cancel-queued-gate-on-queue) be printed as launchable.
 */
export function readyDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined): string | undefined {
  return doneReason(slug, probes, git, exists, read) ?? mergedUnmoved(slug, read?.(`ideas/brainstorm/${slug}.md`) ?? '', git);
}

/**
 * Plain `pool:check <slug>` done check. While an idea file is open on main (brainstorm or in-progress) the verdict comes only from the file side:
 * ideas/done, doneReason, or a shippedDone of REASON_STATUS_DONE / REASON_SLICES_DONE; a merge subject never decides. With no open idea file
 * it is readyDoneReason, shippedDone or directCommitDone. readyDoneReason/mergedUnmoved intentionally differ: they still treat a merge subject as
 * done (for the `--next` ready.md path and its informational "merged but idea not moved" note), reading brainstorm text only.
 */
export function slugDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read?: (rel: string) => string | undefined, shippedDone?: string): string | undefined {
  // An open idea file (brainstorm/in-progress) on main means open work: only ideas/done, a done status or a probe says done, never a merge SUBJECT
  // (ring-plate-water-slow-revise, wraith-veiled-echo-shot, lobby-11, haze were wrongly exit 10). The --next list keeps mergedUnmoved as a note.
  if (exists(`ideas/brainstorm/${slug}.md`) || exists(`ideas/in-progress/${slug}.md`)) {
    // Allow-list: merged, title-match, "all Files touched" and progress-note reasons are not done while the idea is open.
    return doneReason(slug, probes, git, exists, read) ?? (shippedDone === REASON_STATUS_DONE || shippedDone === REASON_SLICES_DONE ? shippedDone : undefined);
  }
  return readyDoneReason(slug, probes, git, exists, read) ?? shippedDone ?? directCommitDone(slug, git, exists);
}

/**
 * The done verdict `--claim` applies (exit 10), shared with `--next` so a printed candidate is never one the claim rejects:
 * slugDoneReason (ideas/done on main, status, probes, merges) or a done file on another unmerged branch (`queued`).
 */
export function claimDoneReason(slug: string, probes: readonly string[], git: Git, exists: (p: string) => boolean, read: ((rel: string) => string | undefined) | undefined, shippedDone: string | undefined, queued: (slug: string) => string | undefined): string | undefined {
  return slugDoneReason(slug, probes, git, exists, read, shippedDone) ?? queued(slug);
}

const normSubject = (s: string): string => s.replace(/^(Merge )+/i, '').replace(/\s*\([\w.-]+\)\s*$/, '').trim().toLowerCase();

/**
 * Already-shipped check for `--claim` (and `--next`): the idea file says done / HARD STOP, a merge subject ends in `(<slug>)`,
 * or a commit subject on main equals the idea's H1 title (Merge prefixes and a trailing `(wp-id)` ignored). Undefined = not shipped.
 */
export function shippedReason(slug: string, text: string, subjects: readonly string[], git?: Git): string | undefined {
  const fin = finishedReason(slug, text, subjects.filter((s) => !isFilingSubject(s)), git && ((files, since) => allFilesTouchedSince(files, since, git)));
  if (fin) return fin;
  const title = /^#\s+(.+)$/m.exec(text)?.[1]?.trim().toLowerCase();
  const hit = title ? subjects.find((s) => normSubject(s) === title) : undefined;
  return hit ? `commit subject matches idea title: ${hit}` : undefined;
}

/** Sim-blocked marker in an idea file: `## Sim-blocked` section or `Sim-blocked:` line whose value starts with yes. */
export { isSimBlocked };

/** Listed files that make a brief a sim brief; with an explicit `--sim no` they are a contradiction (exit 16). */
export const simNoViolations = (b: { files: readonly string[] }): string[] => b.files.filter((f) => SIM_RE.some((r) => r.test(f.replace(/^\.\//, ''))));

/**
 * `--claim` by a builder that already finished its idea on its own branch/worktree (idea moved to ideas/done there, no done file on main yet):
 * that "done" is the caller's own work, so the claim is still recorded. A done state on main always wins.
 */
export function ownBranchDone(slug: string, onMain: (rel: string) => string | undefined, own: (rel: string) => string | undefined): boolean {
  const done = `ideas/done/${slug}.md`;
  if (onMain(done) !== undefined) return false;
  return own(done) !== undefined;
}

/** `--claim`: a gated shippedReason is not done; it gets EXIT_GATED instead of EXIT_DONE. */
export const splitShipped = (r: string | undefined): { done?: string; gated?: string } => (isGatedFinish(r) ? { gated: r } : r ? { done: r } : {});

/** First defined result of several idea readers (main, then the claiming worktree's branch, then its tree). */
export const firstReader = (...readers: ((rel: string) => string | undefined)[]) => (rel: string): string | undefined => {
  for (const f of readers) { const t = f(rel); if (t !== undefined) return t; }
  return undefined;
};

/** Pure claim gate: `read` returns the idea text on main or in the claiming worktree (undefined when absent). Undefined result = allowed. */
export function ideaGate(slug: string, sim: boolean, simHold: boolean, read: (rel: string) => string | undefined): { code: number; reason: string } | undefined {
  // A builder that already moved its idea to ideas/done on its own branch still claims (a done file on main never reaches here: exit 10 first).
  const text = read(`ideas/in-progress/${slug}.md`) ?? read(`ideas/brainstorm/${slug}.md`) ?? read(`ideas/done/${slug}.md`);
  if (text === undefined) return { code: EXIT_NO_IDEA, reason: `no idea file for slug "${slug}" on main or in this worktree (searched ideas/in-progress/${slug}.md and ideas/brainstorm/${slug}.md)` };
  if (!sim && isSimBlocked(text)) return { code: EXIT_SIM_BLOCKED, reason: 'idea is Sim-blocked: it is a sim brief, rerun with --sim yes' };
  if (simHold && (sim || isSimBlocked(text))) return { code: EXIT_SIM_BLOCKED, reason: 'sim-blocked idea while the sim hold is on' };
  return undefined;
}

/** `--next` output: the ready.md slug, else one `candidate <slug>` line per launchable brainstorm idea, else `none`. */
export function nextOutput(ready: string | undefined, candidates: readonly (string | { slug: string; cls: IdeaClass; kind?: BlockerKind; sim?: SimFlag; notBuilder?: string })[]): string {
  if (ready) return ready;
  const line = (c: string | { slug: string; cls: IdeaClass; kind?: BlockerKind; sim?: SimFlag; notBuilder?: string }): string => (typeof c === 'string' ? `candidate ${c}` : `${c.notBuilder ? 'not-builder' : 'candidate'} ${c.slug}${c.notBuilder ? ` (${c.notBuilder})` : ''} [${c.cls}]${c.kind ? ` kind=${c.kind}` : ''}${c.sim ? ` sim=${c.sim}` : ''}`);
  const nb = (c: string | { notBuilder?: string }): boolean => typeof c !== 'string' && c.notBuilder !== undefined;
  return candidates.length ? [...candidates.filter((c) => !nb(c)), ...candidates.filter(nb)].map(line).join('\n') : 'none';
}

/** Brief text that needs the PC (e2e specs, Playwright or real-game screenshots). */
export const needsPc = (text: string): boolean => /\be2e\b|screenshot|playwright/i.test(text);

/**
 * `--next` with the PC not usable (probe `busy`, `down` or `broken`): drops candidates whose idea text needs the PC and counts them.
 * `state` undefined (no fresh probe) hides nothing. `ideaText` and the probe are injected so tests never touch ssh.
 */
export function hidePcBound<T extends { slug: string }>(
  cands: readonly T[], state: string | undefined, ideaText: (slug: string) => string,
): { shown: T[]; hidden: number } {
  if (state === undefined || state === 'up') return { shown: [...cands], hidden: 0 };
  const shown = cands.filter((c) => !needsPc(ideaText(c.slug)));
  return { shown, hidden: cands.length - shown.length };
}

/** Launchable brainstorm ideas under `top` (not taken, not claimed by a live claim, not held/blocked). */
export function brainstormCandidates(top: string, claims: ReadonlyMap<string, Claim>, simHold: boolean): string[] {
  return classedCandidates(top, claims, simHold).map((c) => c.slug);
}

/** Like brainstormCandidates, minus slugs `skip` rejects (done / ghost / sim-blocked), each with its class tag. */
export function classedCandidates(
  top: string, claims: ReadonlyMap<string, Claim>, simHold: boolean, skip: (slug: string) => boolean = () => false,
): { slug: string; cls: IdeaClass; kind: BlockerKind; sim: SimFlag }[] {
  const names = (d: string): string[] => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : []);
  // An idea file can move mid-run (brainstorm -> in-progress): skip it instead of crashing with ENOENT.
  const bs = names(join(top, 'ideas/brainstorm')).flatMap((slug) => {
    try { return [{ slug, text: readFileSync(join(top, 'ideas/brainstorm', `${slug}.md`), 'utf8') }]; } catch { return []; }
  });
  const taken = new Set([...names(join(top, 'ideas/in-progress')), ...names(join(top, 'ideas/done'))]);
  const claimed = new Set([...claims.values()].map((c) => c.slug));
  const text = new Map(bs.map((i) => [i.slug, i.text]));
  const doneSlugs = new Set(names(join(top, 'ideas/done')));
  return launchableIdeas(bs, taken, claimed, simHold).filter((s) => !skip(s) && !hasDoneTwin(s, doneSlugs)).map((slug) => ({ slug, cls: classifyIdea(text.get(slug) ?? ''), kind: blockerKind(text.get(slug) ?? '', slug), sim: inferSim(text.get(slug) ?? '') }));
}

/** Pure: paths from the `Files:` sentence of an idea (text up to the first `. ` or end of line; prose such as "and its test" is dropped). */
export function ideaFiles(text: string): string[] {
  const m = /\bFiles:\s*([^\n]*)/i.exec(text);
  if (!m) return [];
  const sentence = (m[1] as string).split(/\.(?:\s|$)/)[0] as string;
  return sentence.split(/,|\s+and\s+/).map((t) => t.replace(/[`*]/g, '').trim()).filter((t) => /^[\w.@/-]+$/.test(t) && (t.includes('/') || /\.\w+$/.test(t)));
}

const readOnMain =(rel: string): string | undefined => {
  try { return execFileSync('git', ['show', `main:${rel}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return undefined; }
};
const readOnHead = (rel: string): string | undefined => {
  try { return execFileSync('git', ['show', `HEAD:${rel}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return undefined; }
};
const readInTree = (rel: string): string | undefined => (existsSync(rel) ? readFileSync(rel, 'utf8') : undefined);
/** Idea text from main, else the claiming worktree's own branch, else its working tree (a new idea filed on the builder's branch counts). */
const readIdea = firstReader(readOnMain, readOnHead, readInTree);
const doneOnMain = (slug: string): boolean => readOnMain(`ideas/done/${slug}.md`) !== undefined;
const isIdeaOnMain = (slug: string): boolean => ['brainstorm', 'in-progress', 'done'].some((d) => readOnMain(`ideas/${d}/${slug}.md`) !== undefined);

export interface Parsed { simNo: boolean; brief: Brief; probes: string[]; claim: boolean; wait: boolean; launched?: boolean; force: boolean; filesGiven?: boolean; scaffold?: string }
export function parseArgs(argv: readonly string[]): Parsed | undefined {
  const list = (v: string | undefined): string[] => (v ?? '').split(',').map((s) => s.trim()).filter((s) => s && s.toLowerCase() !== 'none');
  /** Values of a list flag: one comma list, or several space-separated values up to the next `--flag`. */
  const multi = (from: number): { vals: string[]; next: number } => {
    const raw: string[] = [];
    let j = from;
    while (j < argv.length && !(argv[j] as string).startsWith('--')) raw.push(argv[j++] as string);
    return { vals: list(raw.join(',')), next: j - 1 };
  };
  let slug: string | undefined;
  const o = { files: [] as string[], shared: [] as string[], probes: [] as string[], sim: false, simNo: false, claim: false, wait: true, launched: false, force: false, filesGiven: false, scaffold: undefined as string | undefined };
  for (let i = 0; i < argv.length; i++) {
    let a = argv[i] as string;
    const eq = a.startsWith('--') ? a.indexOf('=') : -1;
    if (eq > 0) { argv = [...argv.slice(0, i), a.slice(0, eq), a.slice(eq + 1), ...argv.slice(i + 1)]; a = argv[i] as string; }
    if (a === '--files') { const m = multi(i + 1); o.files = m.vals; i = m.next; o.filesGiven = true; }
    else if (a === '--shared') { const m = multi(i + 1); o.shared = m.vals; i = m.next; }
    else if (a === '--probe') o.probes = list(argv[++i]);
    else if (a === '--sim') { const v = argv[++i]; if (v !== 'yes' && v !== 'no') return undefined; o.sim = v === 'yes'; o.simNo = v === 'no'; }
    else if (a === '--claim') o.claim = true;
    else if (a === '--wait') o.wait = true;
    else if (a === '--no-wait') o.wait = false;
    else if (a === '--launched') o.launched = true;
    else if (a === '--force') o.force = true;
    else if (a === '--scaffold-idea') { const v = argv[++i]; if (v === undefined || v.startsWith('--')) return undefined; o.scaffold = v; }
    else if (!a.startsWith('--') && !slug) slug = a.replace(/^.*\//, '').replace(/\.md$/, '');
    else return undefined;
  }
  if (!slug || !isValidSlug(slug)) return undefined;
  return { scaffold: o.scaffold, simNo: o.simNo, brief: { slug, files: o.files, shared: o.shared, sim: o.sim }, probes: o.probes, claim: o.claim, wait: o.wait, launched: o.launched, force: o.force, filesGiven: o.filesGiven };
}

// stderr muted: a vanished branch's `fatal: Not a valid object name` is a skip for the callers that catch, not output.
const gitRaw: Git = (args, input, binary) => execFileSync('git', args, { encoding: binary ? 'latin1' : 'utf8', input, stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 });
const git: Git = gitRaw;

/** `seams.beforeClaimWrite` runs between the verdict and the claim write (tests widen the race window with it). */
export interface PoolCheckSeams { beforeClaimWrite?: () => void }

function main(seams: PoolCheckSeams = {}): number {
  const common = resolve(git(['rev-parse', '--git-common-dir']).trim());
  if (process.argv[2] === '--disk') {
    const wi = process.argv.indexOf('--want');
    const want = wi > 0 ? parseWant(process.argv[wi + 1]) : 1;
    if (want === undefined) { console.error('usage: pnpm pool:check --disk [--want N] (N a positive integer)'); return 2; }
    const v = diskVerdict(freeGb(dirname(common)), want);
    console.log(JSON.stringify(v));
    return v.low ? EXIT_DISK_LOW : 0;
  }
  if (process.argv[2] === '--battery') {
    const bv = batteryVerdict(batteryPct());
    console.log(JSON.stringify(bv));
    return bv.low ? EXIT_BATTERY_LOW : 0;
  }
  if (process.argv[2] === '--pacing') {
    // Read-only: exit 19 while launch pacing would refuse a `--claim` now (any slug), else 0. Used by the Stop hook to stay silent.
    const pv = pacingVerdict('', readClaims(process.env.TTE_LOCK_ROOT || lockRootFor(common), Date.now()), Date.now(), loadavg()[0]);
    console.log(JSON.stringify({ held: pv.code === EXIT_PACING, busy: pv.busy }));
    return pv.code === EXIT_PACING ? EXIT_PACING : 0;
  }
  if (!existsSync(POOL_FLAG) && !existsSync(join(dirname(common), POOL_FLAG))) {
    console.log(JSON.stringify({ noop: true, reason: `${POOL_FLAG} missing` }));
    return 0;
  }
  if (process.argv[2] === '--claim-batch') {
    // Coordinator claim before launching N builders: pacing once for the batch, then one `--claim --no-wait --launched` per slug (pool-claim-batch.ts).
    const out = runClaimBatch(parseBatchSlugs(process.argv[3]), (slug) => {
      const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1] as string, slug, '--claim', '--no-wait', '--launched', ...process.argv.slice(4)], { encoding: 'utf8' });
      const line = r.stdout.trim().split('\n').pop() ?? '';
      let reason: string | undefined;
      try { reason = (JSON.parse(line) as { reason?: string }).reason; } catch { reason = r.stderr.trim().split('\n').pop(); }
      return { code: r.status ?? 1, reason };
    }, () => {
      const pv = pacingVerdict('', readClaims(lockRootFor(common), Date.now()), Date.now(), loadavg()[0]);
      return { code: pv.code === EXIT_PACING ? EXIT_PACING : 0, reason: pv.busy };
    });
    for (const r of out.results) console.log(JSON.stringify(r));
    console.log(JSON.stringify({ batch: out.results.length, recorded: out.results.filter((r) => r.code === 0).length, code: out.code }));
    return out.code;
  }
  if (process.argv[2] === '--locks') {
    console.log(JSON.stringify([...readClaims(lockRootFor(common), Date.now()).values()]));
    return 0;
  }
  if (process.argv[2] === '--release') {
    const slug = process.argv[3];
    if (!slug || !/^[\w.-]+$/.test(slug)) { console.error('usage: pnpm pool:check --release <slug>'); return 2; }
    const n = releaseClaims(lockRootFor(common), slug);
    if (!n) { console.error(`no claim held by slug "${slug}"`); return 2; }
    console.log(JSON.stringify({ slug, released: n }));
    return 0;
  }
  if (process.argv[2] === '--release-abandoned') {
    const apply = process.argv.includes('--yes');
    const now = Date.now();
    const root = lockRootFor(common);
    const claims = [...readClaims(root, now).values()];
    const topR = resolve(git(['rev-parse', '--show-toplevel']).trim());
    const verdicts = releaseVerdicts(abandonedClaims(claims, parseLive(readCoord(coordDir(common), 'live.md')), now), claims, now, {
      ideaDone: (slug) => doneReason(slug, [], git, (p) => existsSync(join(topR, p))) !== undefined,
      lastActivity: worktreeActivity,
    });
    for (const v of verdicts) { if (apply && v.release) releaseClaims(root, v.slug); console.log(releaseAbandonedLine(v, apply)); }
    if (!apply && verdicts.some((v) => v.release)) console.log('dry run; apply with: pnpm pool:check --release-abandoned --yes');
    return 0;
  }
  if (process.argv[2] === '--release-stale') {
    for (const l of releaseStaleClaims(lockRootFor(common), staleProbe(common, gitRaw), Date.now())) console.log(l);
    return 0;
  }
  if (process.argv[2] === '--report') {
    console.log(JSON.stringify(poolReport(readPoolLog(common), Date.now())));
    return 0;
  }
  if (process.argv[2] === '--next') {
    const git = withLogGrepCache(gitRaw); // one `git log main` instead of one full-history --grep scan per idea (pool-git-cache.ts)
    const releasedStale = releaseStaleClaims(lockRootFor(common), staleProbe(common, gitRaw), Date.now());
    for (const l of releasedStale) console.log(l);
    const claims = readClaims(lockRootFor(common), Date.now());
    const topEarly = resolve(git(['rev-parse', '--show-toplevel']).trim());
    const readTopEarly = (rel: string): string | undefined => (existsSync(join(topEarly, rel)) ? readFileSync(join(topEarly, rel), 'utf8') : undefined);
    const queuedEarly = queuedDoneChecker(git(['branch', '--show-current']).trim(), git, undefined, true); // launch pick: UNKNOWN refuses
    const mainFiles = new Set(git(['ls-tree', '-r', '--name-only', 'main', 'ideas/']).split('\n')); // one call; exists/read below hit git only for a listed file
    const existsMain = (rel: string): boolean => mainFiles.has(rel);
    const readMain = (rel: string): string | undefined => (mainFiles.has(rel) ? readOnMain(rel) : undefined);
    const next = pickNext(parseReady(readCoord(coordDir(common), 'ready.md')), (r) => {
      const b: Brief = { slug: r.slug, files: r.files, shared: r.shared, sim: r.sim };
      if (!hasOwnOpenIdea(r.slug, (p) => existsSync(join(topEarly, p)))) return EXIT_DONE; // ghost slug (text-only) or done: never launchable
      return readyDoneReason(r.slug, r.probe, git, (p) => existsSync(join(topEarly, p)), readTopEarly)
        || claimDoneReason(r.slug, r.probe, git, existsMain, readMain, undefined, queuedEarly) ? EXIT_DONE : lockVerdict(b, claims).code;
    });
    if (next) { console.log(next.slug); return 0; }
    const top = resolve(git(['rev-parse', '--show-toplevel']).trim());
    let pcSha: string | null = null;
    try { pcSha = (JSON.parse(readFileSync(join(common, 'tte-gate', 'pc-gate-status.json'), 'utf8')) as { lastGreenSha?: string | null }).lastGreenSha ?? null; } catch { /* no record: hold stays */ }
    const hold = simHoldFor(simHoldActive(top), nightlyLine(common, Date.now()), greenGateLiftsNotPushed(pcSha, git));
    const readTop = (rel: string): string | undefined => (existsSync(join(top, rel)) ? readFileSync(join(top, rel), 'utf8') : undefined);
    const bsAll = join(top, 'ideas/brainstorm');
    const mainIdeas = mainIdeaLookup(git, existsSync(bsAll) ? readdirSync(bsAll).filter((f) => f.endsWith('.md')).map((f) => readFileSync(join(bsAll, f), 'utf8')) : [], (rel) => readOnMain(rel) !== undefined);
    const all = classedCandidates(top, claims, false, (slug) => ideaGate(slug, false, hold, readTop) !== undefined);
    const subjects = git(['log', '-400', '--format=%s', 'main']).split('\n');
    const shipped = (slug: string): string | undefined => shippedReason(slug, readTop(`ideas/brainstorm/${slug}.md`) ?? '', subjects, git);
    const linkers = ['ideas/done', 'docs/design'].flatMap((d) => (existsSync(join(top, d)) ? readdirSync(join(top, d)).filter((f) => f.endsWith('.md')).map((f) => readFileSync(join(top, d, f), 'utf8')) : []));
    const unmoved = (slug: string): string | undefined => {
      const text = readTop(`ideas/brainstorm/${slug}.md`) ?? '';
      return isOpenParent(slug, text, linkers) ? undefined : mergedUnmoved(slug, text, git);
    };
    const queuedDone = queuedDoneChecker(git(['branch', '--show-current']).trim(), git);
    const claimDone = (slug: string): string | undefined => claimDoneReason(slug, [], git, existsMain, readMain, undefined, queuedDone);
    const part = partitionNext(all, (slug) => claimDone(slug) !== undefined || doneReason(slug, [], git, (p) => existsSync(join(top, p)), readTop) !== undefined
      || unmoved(slug) !== undefined
      || queuedDone(slug) !== undefined
      || (shipped(slug) !== undefined && !isGatedFinish(shipped(slug))), hold, (slug) => isGatedFinish(shipped(slug)),
      (slug) => blockedByReason(readTop(`ideas/brainstorm/${slug}.md`) ?? '', mainIdeas.doneOnMain, mainIdeas.isIdeaOnMain) !== undefined || frozenPath(readTop(`ideas/brainstorm/${slug}.md`) ?? '') !== undefined, process.argv.includes('--all'),
      (slug) => hasSimYes(readTop(`ideas/brainstorm/${slug}.md`) ?? ''),
      (slug) => isClaudeOnly(readTop(`ideas/brainstorm/${slug}.md`) ?? ''));
    let pcState: string | undefined;
    try { pcState = readCache(cacheFile(top), Date.now(), 600)?.state; } catch { /* no probe: hide nothing */ }
    const gatesUp = runningGates(join(common, 'tte-gate'));
    const gateWait = part.shown.map((c) => ({ c, why: runningGateReason(readTop(`ideas/brainstorm/${c.slug}.md`) ?? '', gatesUp) }));
    for (const w of gateWait) if (w.why) console.log(`${w.c.slug}: skipped, ${w.why}`);
    part.shown = gateWait.filter((w) => !w.why).map((w) => w.c);
    const pcPart = hidePcBound(part.shown, pcState, (slug) => readTop(`ideas/brainstorm/${slug}.md`) ?? '');
    const out = { candidates: nextOutput(undefined, pcPart.shown), blocked: [] as string[], summary: [] as string[], rest: [] as string[] };
    out.summary.push(parallelCapLine(parallelCap(pcPart.shown.filter((c) => !c.notBuilder).map((c) => ({ slug: c.slug, text: readTop(`ideas/brainstorm/${c.slug}.md`) ?? '' })), SHARED_FILES)));
    out.summary.push(hiddenLine(part.hidden) + (pcPart.hidden ? `${part.hidden && Object.values(part.hidden).some((n) => n > 0) ? '; ' : ' '}${String(pcPart.hidden)} pc-bound (PC ${pcState ?? '?'})` : ''));
    for (const c of all) { const st = staleLocation(c.slug, readTop); if (st) out.rest.push(`${c.slug}: ${st}`); }
    const staleSlugs: string[] = [];
    for (const c of all) { const m = unmoved(c.slug); if (m) { staleSlugs.push(c.slug); out.rest.push(`${c.slug}: merged but idea not moved to done (${m})`); } }
    const staleFix = staleFixLine(staleSlugs);
    if (staleFix) out.rest.push(staleFix);
    for (const l of inflightLines(claims)) out.summary.push(l);
    const bsDir = join(top, 'ideas/brainstorm');
    const ideas = existsSync(bsDir) ? readdirSync(bsDir).filter((f) => f.endsWith('.md')).map((f) => ({ slug: f.slice(0, -3), text: readFileSync(join(bsDir, f), 'utf8') })) : [];
    const shown = new Set(part.shown.map((c) => c.slug));
    const running = new Set([...claims.values()].map((c) => c.slug));
    const claimants = new Map([...claims.values()].map((c) => [c.slug, basename(c.worktree)] as const));
    const isDone = (slug: string, text: string): boolean | 'unmerged' => {
      const c = claimDone(slug);
      if (c !== undefined) return c === queuedDone(slug) ? 'unmerged' : true;
      const sh = shippedReason(slug, text, subjects, git);
      return doneReason(slug, [], git, (p) => existsSync(join(top, p)), readTop) !== undefined || (sh !== undefined && !isGatedFinish(sh));
    };
    for (const l of blockerLines(ideas.filter((i) => !shown.has(i.slug)), { isDone: (s) => isDone(s, ideas.find((i) => i.slug === s)?.text ?? ''), running, simHold: hold, claimants })) out.blocked.push(l);
    for (const i of ideas) { const r = blockedByReason(i.text, mainIdeas.doneOnMain, mainIdeas.isIdeaOnMain); if (r && !shown.has(i.slug)) out.blocked.push(`blocked-by ${i.slug}: ${r}`); }
    for (const i of ideas) if (simMismatch(i.text)) out.rest.push(`warn sim-mismatch ${i.slug}`);
    for (const l of untestedLines(untestedModules(readTsTree(top), untestedSkipSlugs(top, running)), process.argv.includes('--all'))) out.rest.push(l);
    const held = ideas.flatMap((i) => {
      const q = queuedDone(i.slug);
      const b = q ? /unmerged branch (\S+)/.exec(q)?.[1] : undefined;
      return b && claimDone(i.slug) === q ? [{ slug: i.slug, branch: b }] : [];
    });
    for (const l of orderNextLines({ ...out, stale: staleIdeasLine(staleSlugs), held: heldDoneLine(held) })) console.log(l);
    return part.shown.some((c) => !c.notBuilder) ? 0 : 1;
  }
  if (process.argv[2] === '--ideas') {
    const names = (d: string): string[] => (existsSync(d) ? readdirSync(d).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3)) : []);
    const top = resolve(git(['rev-parse', '--show-toplevel']).trim());
    const bs = names(join(top, 'ideas/brainstorm')).map((slug) => ({ slug, text: readFileSync(join(top, 'ideas/brainstorm', `${slug}.md`), 'utf8') }));
    const taken = new Set([...names(join(top, 'ideas/in-progress')), ...names(join(top, 'ideas/done'))]);
    const claimed = new Set([...readClaims(lockRootFor(common), Date.now()).values()].map((c) => c.slug));
    for (const l of dryReport(launchableIdeas(bs, taken, claimed, simHoldActive(top)).length)) console.log(l);
    return 0;
  }
  const p = parseArgs(process.argv.slice(2));
  if (!p) {
    console.error('usage: pnpm pool:check <slug> [--files a,b] [--shared a,b] [--sim yes|no] [--probe sym,sym] [--claim [--no-wait] [--scaffold-idea "<title>"]] [--force] | --locks | --release <slug> | --release-abandoned [--yes] | --release-stale | --next [--all] | --ideas | --report | --disk [--want N]');
    return 2;
  }
  const bv = p.claim && !p.force ? batteryVerdict(batteryPct()) : undefined;
  if (bv?.low) {
    console.log(JSON.stringify({ slug: p.brief.slug, code: EXIT_BATTERY_LOW, sim: isSimBrief(p.brief), reason: bv.line }));
    return EXIT_BATTERY_LOW;
  }
  if (p.claim && !p.force) {
    // Before the idea scaffold below: a scaffolded file would make the worktree dirty.
    const count = (args: string[]): number => Number(git(args).trim());
    try {
      const sv = staleBaseVerdict({ behind: count(['rev-list', '--count', '--first-parent', 'HEAD..main']), ownCommits: count(['rev-list', '--count', 'main..HEAD']), clean: git(['status', '--porcelain']).trim() === '' }, git(['rev-parse', '--short=7', 'HEAD']).trim());
      if (sv.action === 'refuse') {
        console.error(sv.line);
        console.log(JSON.stringify({ slug: p.brief.slug, code: EXIT_STALE_WORKTREE_BASE, sim: isSimBrief(p.brief), reason: sv.line }));
        return EXIT_STALE_WORKTREE_BASE;
      }
      if (sv.action === 'warn') console.error(sv.line);
    } catch { /* no local main or not a repo: nothing to measure */ }
  }
  const root = lockRootFor(common);
  if (p.claim && !p.force && p.scaffold !== undefined && readIdea(`ideas/in-progress/${p.brief.slug}.md`) === undefined && readIdea(`ideas/brainstorm/${p.brief.slug}.md`) === undefined
    && !doneReason(p.brief.slug, p.probes, git, (rel) => readOnMain(rel) !== undefined, readOnMain)) {
    const sc = scaffoldIdea(resolve(git(['rev-parse', '--show-toplevel']).trim()), p.brief.slug, p.scaffold, localDate());
    if (!sc.ok) { console.log(JSON.stringify({ slug: p.brief.slug, code: 2, sim: isSimBrief(p.brief), reason: sc.reason })); return 2; }
    console.error(`scaffolded ${sc.path}`);
  }
  const claimText = p.claim && !p.force ? readIdea(`ideas/in-progress/${p.brief.slug}.md`) ?? readIdea(`ideas/brainstorm/${p.brief.slug}.md`) : undefined;
  const shippedOrGated = p.force || claimText === undefined ? undefined : shippedReason(p.brief.slug, claimText, git(['log', '-400', '--format=%s', 'main']).split('\n'));
  const split = splitShipped(shippedOrGated);
  const gatedWhy = split.gated;
  const ownBranch = git(['branch', '--show-current']).trim();
  const doneRaw = p.force ? undefined : claimDoneReason(p.brief.slug, p.probes, git, (rel) => readOnMain(rel) !== undefined, readOnMain, split.done, queuedDoneChecker(ownBranch, git, undefined, true)); // plain form too: it vets briefs, so it must match --claim's exit 10
  const own = firstReader(readOnHead, readInTree);
  const done = doneRaw && p.claim && ownBranchDone(p.brief.slug, readOnMain, own) ? undefined : doneRaw;
  const lie = !done && p.claim && p.simNo ? simNoViolations(p.brief) : [];
  const gate = !done && gatedWhy ? { code: EXIT_GATED, reason: gatedWhy }
    : lie.length ? { code: EXIT_SIM_NO_LIE, reason: `--sim no but files touch sim paths: ${lie.join(', ')}` }
    : !done && !p.force && !p.claim && readIdea(`ideas/in-progress/${p.brief.slug}.md`) === undefined && readIdea(`ideas/brainstorm/${p.brief.slug}.md`) === undefined
      ? ideaGate(p.brief.slug, false, false, () => undefined)
    : !done && p.claim ? ideaGate(p.brief.slug, isSimBrief(p.brief), simHoldActive(resolve(git(['rev-parse', '--show-toplevel']).trim())), readIdea) : undefined;
  const ideaText = readIdea(`ideas/in-progress/${p.brief.slug}.md`) ?? readIdea(`ideas/brainstorm/${p.brief.slug}.md`) ?? (p.claim ? readIdea(`ideas/done/${p.brief.slug}.md`) : undefined) ?? '';
  const dep = !done && !p.force && !gate ? unmergedDeps(ideaText, doneOnMain, isIdeaOnMain).join(', ') : '';
  const bbValue = blockedByValue(ideaText);
  const freeText = !done && !p.force && !gate && dep === '' && bbValue !== undefined && blockerDeps(ideaText, isIdeaOnMain).length === 0 ? bbValue : undefined;
  const noteBlock = !done && !p.force && !gate && dep === '' ? freeText ?? progressBlocked(ideaText) : undefined;
  const running = !done && !gate && !dep && !noteBlock && p.claim ? runningGateReason(readIdea(`ideas/in-progress/${p.brief.slug}.md`) ?? readIdea(`ideas/brainstorm/${p.brief.slug}.md`) ?? '', runningGates(join(common, 'tte-gate'))) : undefined;
  const decideLocked = (): { code: number; busy?: string } => {
    for (const s of releaseMergedClaims(root, (slug) => slug !== p.brief.slug && mergedOnMain(slug, git))) console.error(`released claims of merged slug ${s}`);
    const lock = done ? { code: EXIT_DONE, busy: undefined } : running ? { code: EXIT_GATE_RUNNING, busy: running } : dep !== '' ? { code: EXIT_BLOCKED_BY, busy: `blocked-by ${dep} not merged to main` } : noteBlock ? { code: EXIT_BLOCKED_BY, busy: `blocked-by ${p.brief.slug}: ${noteBlock}` } : gate ? { code: gate.code, busy: gate.reason } : lockVerdict(p.brief, readClaims(root, Date.now()), Date.now());
    const held = lock.code === 0 && p.claim && heldByWorktree(p.brief.slug, readClaims(root, Date.now()), process.cwd());
    if (held) return { code: 0, busy: 'already held by you' };
    const overlap = lock.code === 0 && p.claim ? overlapHolders(p.brief, readBriefFiles(root), Date.now()) : [];
    if (overlap.length) return { code: EXIT_FILES_OVERLAP, busy: overlap.join('; ') };
    // `--launched`: the builder is already running, so pacing (a launch throttle) must not drop its claim; it still prints the warning.
    const pv = lock.code === 0 && p.claim ? pacingVerdict(p.brief.slug, readClaims(root, Date.now()), Date.now(), loadavg()[0]) : lock;
    if (p.launched && pv.code === EXIT_PACING) console.error(`launched: pacing ignored for a running builder (${pv.busy ?? ''}); claim recorded`);
    // `--no-wait` is the running builder's own claim (the coordinator waits): record it despite pacing, but keep exit 19 so the report shows it.
    const lateRecord = !p.wait && !p.launched && pv.code === EXIT_PACING;
    if (lateRecord) console.error(`pacing ${pv.busy ?? ''}: claim recorded anyway for the running builder (--no-wait); exit 19`);
    const v = p.launched && pv.code === EXIT_PACING ? { code: 0 } : pv;
    if ((v.code === 0 || lateRecord) && p.claim) {
      seams.beforeClaimWrite?.();
      // A re-claim keeps the original `since`, so it does not count again toward other slugs' pacing.
      writeClaims(root, p.brief, process.cwd(), recentOwnClaim(p.brief.slug, readClaims(root, Date.now()), Date.now())?.since ?? Date.now());
    }
    return v;
  };
  // The read-verdict-write must be atomic across processes, or two claims both win the sim slot / a shared file.
  const decide = (): { code: number; busy?: string } => (p.claim ? withClaimLock(root, decideLocked) : decideLocked());
  const guarded = (): { code: number; busy?: string } => {
    try { return decide(); } catch (e) {
      if (!(e instanceof ClaimLockBusyError)) throw e;
      return { code: EXIT_CLAIM_LOCK_BUSY, busy: e.message };
    }
  };
  const sleep = (ms: number): void => {
    for (let left = ms; left > 0; left -= HEARTBEAT_MS) {
      console.error(`launch pacing: waiting, ${String(Math.round(left / 1000))} s left before retrying the claim`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, Math.min(left, HEARTBEAT_MS));
    }
  };
  const v = p.claim && p.wait ? claimWithWait(guarded, sleep, EXIT_PACING, undefined, randomJitterMs) : guarded();
  if (v.code === EXIT_PACING && p.claim && p.wait) console.error(`launch pacing: still refused after waiting ${String(Math.round(((v as { waitedMs?: number }).waitedMs ?? 0) / 1000))} s (cap ${String(WAIT_CAP_MS / 1000)} s); claim NOT recorded, exit 19`);
  console.log(JSON.stringify({ slug: p.brief.slug, code: v.code, sim: isSimBrief(p.brief) || isSimBlocked(ideaText), reason: done ?? v.busy ?? 'launchable' }));
  return v.code;
}

/** Race-delay env parse: digits only and a safe integer, else the default 0 (rejects `1e3`, `0x10`, ' 5'). */
export function parseRaceDelayMs(raw: string | undefined): number {
  if (raw === undefined || !/^[0-9]+$/.test(raw)) return 0;
  const n = Number(raw);
  return Number.isSafeInteger(n) ? n : 0;
}

if (process.argv[1]?.endsWith('pool-check.ts')) {
  const gap = parseRaceDelayMs(process.env.TTE_POOL_RACE_DELAY_MS); // CLI entry only: the race test widens the read-to-write window
  process.exit(main(gap > 0 ? { beforeClaimWrite: () => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, gap); } } : {}));
}
