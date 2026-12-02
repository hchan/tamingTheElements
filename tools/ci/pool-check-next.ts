/**
 * Pool refill helpers (pure, no git): `pickNext` for `pool:check --next` and the efficiency log behind `pnpm pool:log` /
 * `pool:check --report`. Log = JSONL `<git common dir>/tte-gate/pool-log.jsonl` (append-only, no host data).
 */
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReadyRow } from './coord-state';
import { frozenPath } from './pool-frozen';

export const POOL_LOG = 'pool-log.jsonl';
export const REPORT_WINDOW_MS = 24 * 3600_000;

/** First ready entry whose verdict is launchable (code 0); `verdict` wraps the done + claim checks. */
export function pickNext(rows: readonly ReadyRow[], verdict: (r: ReadyRow) => number): ReadyRow | undefined {
  return rows.find((r) => verdict(r) === 0);
}

export interface PoolLogEntry {
  ts: number; slug: string; toolCalls: number; files: number; checks: string; alreadyDone: boolean; outcome: string;
}

export const poolLogPath = (common: string): string => join(common, 'tte-gate', POOL_LOG);

export function appendPoolLog(common: string, e: PoolLogEntry): void {
  mkdirSync(join(common, 'tte-gate'), { recursive: true });
  appendFileSync(poolLogPath(common), `${JSON.stringify(e)}\n`);
}

export function readPoolLog(common: string): PoolLogEntry[] {
  const p = poolLogPath(common);
  if (!existsSync(p)) return [];
  const out: PoolLogEntry[] = [];
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    try { if (line.trim()) out.push(JSON.parse(line) as PoolLogEntry); } catch { /* skip bad line */ }
  }
  return out;
}

const median = (xs: number[]): number => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2;
};

export interface PoolReport { launches: number; duplicates: number; dupRate: number; medianToolCalls: number; medianFiles: number }

/** Last 24 h. A duplicate is `alreadyDone` or outcome `dup`. */
export function poolReport(entries: readonly PoolLogEntry[], now: number): PoolReport {
  const w = entries.filter((e) => now - e.ts <= REPORT_WINDOW_MS);
  const duplicates = w.filter((e) => e.alreadyDone || e.outcome === 'dup').length;
  return {
    launches: w.length, duplicates, dupRate: w.length ? Math.round((duplicates / w.length) * 100) / 100 : 0,
    medianToolCalls: median(w.map((e) => e.toolCalls)), medianFiles: median(w.map((e) => e.files)),
  };
}

/** Parses `<slug> --tool-calls N --files N --checks a,b --already-done y|n --outcome merged|abandoned|dup`. */
export function parseLogArgs(argv: readonly string[], now: number): PoolLogEntry | undefined {
  let slug: string | undefined;
  const e: PoolLogEntry = { ts: now, slug: '', toolCalls: 0, files: 0, checks: '', alreadyDone: false, outcome: 'merged' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] as string;
    const v = argv[i + 1];
    if (a === '--tool-calls' || a === '--files') {
      const n = Number(v);
      if (!Number.isInteger(n) || n < 0) return undefined;
      if (a === '--files') e.files = n; else e.toolCalls = n;
      i++;
    } else if (a === '--checks' && v !== undefined) { e.checks = v; i++; }
    else if (a === '--already-done' && v !== undefined) { e.alreadyDone = v === 'y'; i++; }
    else if (a === '--outcome' && v !== undefined) { e.outcome = v; i++; }
    else if (!a.startsWith('--') && !slug) slug = a;
    else return undefined;
  }
  if (!slug || !/^[\w.-]+$/.test(slug)) return undefined;
  e.slug = slug;
  return e;
}

export const DRY_THRESHOLD = 5;
/** Owner-gated (ideas/README.md "Owner-gated, do not queue"): never launchable by the pool. */
const HELD_SLUG = /^roster24/;
const OWNER_BLOCKED = /^blocked-by:\s*['"]?owner/im;
/** Front matter `status: done` (a finished idea still filed under brainstorm). */
const DONE_STATUS = /^status:\s*done\b/m;
const HELD_STATUS = /^status:\s*(held|parked|blocked|owner-gated)\b/m;

export interface IdeaFile { slug: string; text: string }

/** Plan-only ideas need a builder brief, not a launch. */
const PLAN_SECTION = /^## Plan\b/m;
/** Needs the GPU PC, the art session or the backend session: a coordinator builder cannot run it. */
const BLOCKED_ON = /\b(blocked on|needs|waits? for|requires)\b[^\n]{0,40}\b(PC|GPU|art session|art-gpu|backend)\b|^status:\s*blocked/im;
const TOUCHES_SIM = /SIM_VERSION|src\/core|\bgolden/i;
/** Sim hold marker (gitignored `.claude/*.on`) or env `TTE_SIM_HOLD=1`: no sim-touching idea is launchable. */
export const simHoldActive = (top: string, env: NodeJS.ProcessEnv = process.env): boolean =>
  env.TTE_SIM_HOLD === '1' || existsSync(join(top, '.claude', 'sim-hold.on'));

/** A green PC gate on a main commit that origin/main lacks lifts the NOT PUSHED hold (owner, 2026-11-29). */
export const GREEN_GATE_MAX_BEHIND = 30;
export type GitRead = (args: string[]) => string;

/** True when `lastGreenSha` is an ancestor of main, not of origin/main, and main is within GREEN_GATE_MAX_BEHIND commits of it. Any git failure means no. */
export function greenGateLiftsNotPushed(lastGreenSha: string | null | undefined, git: GitRead): boolean {
  if (!lastGreenSha || !/^[0-9a-f]{7,40}$/.test(lastGreenSha)) return false;
  const isAnc = (a: string, b: string): boolean => { try { git(['merge-base', '--is-ancestor', a, b]); return true; } catch { return false; } };
  try {
    if (!isAnc(lastGreenSha, 'main') || isAnc(lastGreenSha, 'origin/main')) return false;
    return Number(git(['rev-list', '--count', `${lastGreenSha}..main`]).trim()) <= GREEN_GATE_MAX_BEHIND;
  } catch { return false; }
}

/** Sim hold for `--next`: the explicit owner hold always applies; NOT PUSHED applies unless a green PC gate lifts it. */
export const simHoldFor = (explicit: boolean, nightly: string, lifted: boolean): boolean =>
  explicit || (nightly.startsWith('NOT PUSHED') && !lifted);

/** A done file shares the idea's slug, or one slug is a whole-segment prefix of the other with at least 3 segments (`x-y-z` vs `x-y-z-minus-320`). */
export function hasDoneTwin(slug: string, done: ReadonlySet<string>): boolean {
  if (done.has(slug)) return true;
  const seg = (s: string): string[] => s.split('-');
  const a = seg(slug);
  for (const d of done) {
    const b = seg(d);
    const n = Math.min(a.length, b.length);
    if (n >= 3 && a.slice(0, n).join('-') === b.slice(0, n).join('-')) return true;
  }
  return false;
}

/** Brainstorm ideas a tick could launch: not taken/claimed/held, no `## Plan` yet, not blocked on PC/GPU/art/backend, no sim under a sim hold. */
export function launchableIdeas(
  brainstorm: readonly IdeaFile[], taken: ReadonlySet<string>, claimedSlugs: ReadonlySet<string>, simHold = false,
): string[] {
  return brainstorm
    .filter((i) => !taken.has(i.slug) && !DONE_STATUS.test(i.text) && !claimedSlugs.has(i.slug) && !HELD_SLUG.test(i.slug) && !HELD_STATUS.test(i.text) && !OWNER_BLOCKED.test(i.text)
      && !PLAN_SECTION.test(i.text) && !BLOCKED_ON.test(i.text) && !(simHold && TOUCHES_SIM.test(i.text)))
    .map((i) => i.slug);
}

/** Lines for `pool:check --ideas`; the RUNNING DRY line appears when fewer than DRY_THRESHOLD are left. */
export function dryReport(n: number): string[] {
  const out = [`launchable ideas left: ${n}`];
  if (n < DRY_THRESHOLD) out.push(`RUNNING DRY: file follow-ups (screenshots, reruns, re-bakes, unrecorded reds) before the queue is empty (${n} < ${DRY_THRESHOLD})`);
  return out;
}

/** Kinds no coordinator builder can take (backend/relay session, owner, art session); `pool:check --next --all` shows them. */
export const NON_BUILDER_KINDS: ReadonlySet<string> = new Set(['relay', 'owner', 'art']);
export type HideReason = 'done' | 'gated' | 'sim-held' | 'archon' | 'gems' | 'art' | 'blocked' | 'sim-yes' | 'owner' | 'relay';
const ARCHON_SLUG = /(^|-)archon(-|$)/;
const GEMS_SLUG = /(^|-)gems?(-|$)/;
/** Front matter `blocked-by:` (also inside a `sim: no | size: S | blocked-by: x` line) whose value is not none/empty. */
/** Front matter or body `sim: yes` line (also `... | sim: yes | ...`): a sim-bound brief, hidden from `--next` unless `--all`. */
export const hasSimYes = (text: string): boolean => /^(?:[\w-]+:[^\n]*\|\s*)?sim:\s*yes\b/im.test(text) || /^Sim-blocked:\s*yes\b/im.test(text);
export function hasBlockedBy(text: string): boolean {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const v = /(?:^|\|\s*)blocked-by:\s*([^\n|]*)/m.exec(fm)?.[1]?.trim().replace(/^['"]|['"]$/g, '').toLowerCase();
  return v !== undefined && v !== '' && !/^none\b/.test(v) && v !== 'null' && v !== '-';
}
export interface NextPartition { shown: { slug: string; cls: IdeaClass; sim?: 'yes' | 'no' | 'unknown' }[]; hidden: Record<HideReason, number> }

/** `--next` filter: hide done/ghost ideas, sim-class ideas while `simHold`, Archon and gems ideas (by slug), and art-class ideas. First matching reason counts. */
export function partitionNext(
  cands: readonly { slug: string; cls: IdeaClass; kind?: BlockerKind; sim?: 'yes' | 'no' | 'unknown' }[], isDone: (slug: string) => boolean, simHold: boolean,
  isGated: (slug: string) => boolean = () => false,
  isBlocked: (slug: string) => boolean = () => false,
  showAll = false,
  isSimYes: (slug: string) => boolean = () => false,
): NextPartition {
  const out: NextPartition = { shown: [], hidden: { done: 0, gated: 0, 'sim-held': 0, archon: 0, gems: 0, art: 0, blocked: 0, 'sim-yes': 0, owner: 0, relay: 0 } };
  for (const c of cands) {
    if (isDone(c.slug)) out.hidden.done++;
    else if (isGated(c.slug)) out.hidden.gated++;
    else if (simHold && c.cls === 'sim') out.hidden['sim-held']++;
    else if (ARCHON_SLUG.test(c.slug)) out.hidden.archon++;
    else if (GEMS_SLUG.test(c.slug)) out.hidden.gems++;
    else if (c.cls === 'art') out.hidden.art++;
    else if (isBlocked(c.slug)) out.hidden.blocked++;
    else if (!showAll && isSimYes(c.slug)) out.hidden['sim-yes']++;
    else if (c.kind !== undefined && NON_BUILDER_KINDS.has(c.kind)) {
      // owner, relay and art kinds are counted per kind (art joins the art-class count); `--all` counts them too but still lists the candidate.
      out.hidden[c.kind === 'art' ? 'art' : (c.kind as 'owner' | 'relay')]++;
      if (showAll) out.shown.push(c);
    } else out.shown.push(c);
  }
  return out;
}

/** One line: `hidden N: a done, g gated, b sim-held, c archon, d gems, e art, f blocked, h owner, i relay` (zero reasons omitted; `hidden 0` when none). */
export function hiddenLine(h: Record<HideReason, number>): string {
  const keys = Object.keys(h) as HideReason[];
  const total = keys.reduce((n, k) => n + h[k], 0);
  const parts = keys.filter((k) => h[k] > 0).map((k) => `${String(h[k])} ${k}`);
  return total ? `hidden ${String(total)}: ${parts.join(', ')}` : 'hidden 0';
}

/** Sim-blocked marker in an idea file: `## Sim-blocked` section or `Sim-blocked:` line whose value starts with yes. */
export const isSimBlocked = (text: string): boolean => /^(##\s*Sim-blocked\s*\n+|Sim-blocked:\s*)\s*yes\b/im.test(text);

export type IdeaClass = 'sim' | 'art' | 'epic' | 'small';
/** Class tag for `--next`: sim beats art beats epic; everything else is small. Reads the front matter `class:` first. */
export function classifyIdea(text: string): IdeaClass {
  const fm = /^class:\s*(sim|art|epic|small)\b/m.exec(text);
  if (fm) return fm[1] as IdeaClass;
  const simFm = /^(?:[\w-]+:[^\n]*\|\s*)?sim:\s*(yes|no)\b/m.exec(text);
  if (simFm?.[1] === 'yes' || isSimBlocked(text)) return 'sim';
  if (simFm?.[1] !== 'no' && TOUCHES_SIM.test(text)) return 'sim';
  if (/^art:|\b(sprites?|contact sheet)\b/im.test(text)) return 'art';
  if (/^status:\s*epic\b/m.test(text) || /\bepics\/|\bepic\b/i.test(text)) return 'epic';
  return 'small';
}

/** Sim flag shown by `--next`: the `sim:` front matter line, else yes when the text mentions src/core, golden or SIM_VERSION, else unknown. */
export type SimFlag = 'yes' | 'no' | 'unknown';
export function simFlag(text: string): SimFlag {
  const m = /^(?:[\w-]+:[^\n]*\|\s*)?sim:\s*(yes|no)\b/im.exec(text);
  if (m) return m[1]!.toLowerCase() as 'yes' | 'no';
  return TOUCHES_SIM.test(text) ? 'yes' : 'unknown';
}

/** True when a `finishedReason`/`shippedReason` answer means gated (not shipped). */
export const isGatedFinish = (r: string | undefined): boolean => r?.startsWith('gated: ') === true;

/** Idea-filing merges reuse the slug but do not mean the builder finished. */
const FILING_MERGE = /\bMerge (?:File|Add idea|Close) /;

/** finishedReason verdicts read from the idea file itself; the only ones an open idea file on main may report as done (see slugDoneReason). */
export const REASON_STATUS_DONE = 'idea file status done';
export const REASON_SLICES_DONE = 'progress: all slices DONE, none OPEN';

/** `--next` hides an idea whose own file says `status: done`, or that a merge commit on main already names as `(<slug>)` (the builder finished; a leftover brainstorm file is stale). */
export function finishedReason(
  slug: string, text: string, mergeSubjects: readonly string[], filesOnMain?: (files: string[], since: string) => boolean,
): string | undefined {
  if (/^status:\s*done\b/m.test(text)) return REASON_STATUS_DONE;
  const note = progressStop(text);
  if (note) return `progress note: ${note}`;
  const gate = gatedReason(text);
  if (gate) return `gated: ${gate}`;
  if (slicesFinished(text)) return REASON_SLICES_DONE;
  // An audit merge `(<slug>)` while a slice is still OPEN is not completion (slice branches are `<slug>-<slice>`).
  const m = hasOpenSlice(text) ? undefined : mergeSubjects.find((s) => /\bMerge /.test(s) && !FILING_MERGE.test(s) && s.trimEnd().endsWith(`(${slug})`));
  if (m) return `merged: ${m}`;
  const files = ideaFiles(text);
  const since = /^added:\s*(\d{4}-\d{2}-\d{2})/m.exec(text)?.[1];
  return filesOnMain && since && files.length && filesOnMain(files, since) ? `all Files touched on main since ${since}` : undefined;
}

/**
 * True when a bullet line `- OPEN slice...` exists anywhere in the idea (`- OPEN slice:`, `- OPEN slice A (sim yes):`). Builders write the slice list under
 * `### Follow-up slices` or a `## Follow-up slices` section as often as under `## Progress`, and the colon is optional, so the old Progress-only
 * `OPEN slice:` match missed most ideas and `--next` kept listing audit-merged ideas as "merged but not moved".
 */
export function hasOpenSlice(text: string): boolean {
  return text.split('\n').some((l) => /^\s*[-*]\s*OPEN slice\b/.test(l));
}

/** Paths on an idea's `Files:` line: backticked tokens, else comma-separated; only tokens that look like paths (contain `/` or `.`). */
export function ideaFiles(text: string): string[] {
  const line = /^[\s*_-]*Files:[*_\s]*([^\n]*)$/im.exec(text)?.[1] ?? '';
  const ticks = [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1] as string);
  const raw = ticks.length ? ticks : line.split(',').map((t) => t.trim().replace(/[.;]$/, ''));
  return raw.filter((t) => /^[\w@./-]+$/.test(t) && /[/.]/.test(t));
}

/** True when every file has at least one commit on main since `since` (YYYY-MM-DD); `git` is injected. */
export function allFilesTouchedSince(files: readonly string[], since: string, git: (args: string[]) => string): boolean {
  return files.every((f) => git(['log', '-1', '--format=%H', `--since=${since}T00:00:00`, 'main', '--', f]).trim() !== '');
}

/** Also a Progress line starting `done` (after an optional date) or `view-only slice done`; `DONE slice:` lines are handled by slicesFinished. */
const STOP_NOTE = /HARD STOP|\bblocked\b|already on main|view-only slice (?:is )?done|^[-*\s]*(?:\d{4}-\d{2}-\d{2}\s+)?done\b(?!\s+slice)/i;
/** Leading status marker (after bullet and optional date): the line itself is the status, not a sentence mentioning one. */
const LEAD_NOTE = /^[-*>\s]*(?:\d{4}-\d{2}-\d{2}\s+)?(?:HARD STOP|blocked\b|already on main|view-only slice (?:is )?done|done\b(?!\s+slice))/i;
/** Slice bullets and gap-audit lines: their "blocked" is about one slice, not the idea. */
const SLICE_LINE = /^[-*>\s]*(?:\*\*)?(?:slice\b|[A-Z]\s*\(|(?:OPEN|DONE)\b)|\bOPEN\b/;
/** A last builder's `## Progress` section saying HARD STOP, blocked or already on main: hide the idea from `--next`. Returns the matching line. */
export function progressStop(text: string): string | undefined {
  const m = /^##\s+Progress\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(text);
  if (!m) return undefined;
  const lines = (m[1] as string).split('\n');
  const open = lines.some((l) => /^\s*[-*]\s*OPEN slice\b/.test(l));
  const hit = lines.find((l) => (STOP_NOTE.test(l) && !SLICE_LINE.test(l) && !open) || (LEAD_NOTE.test(l) && !SLICE_LINE.test(l)));
  return hit?.trim().slice(0, 100);
}

const PROGRESS_RE = /^##\s+Progress\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m;
const GATE_LINE = /^[\s>*_-]*(Blocked by\b|Owner-gated:\s*yes\b|Soak:)/i;
const VERIFY_ONLY = /verify only|Recommended known-red\.json change/i;

/**
 * Why an idea waits on something no builder can do (soak period, owner, PC install, or only a known-red.json edit after a verify run):
 * a body line (outside `## Progress`) starting `Blocked by` / `Owner-gated: yes` / `Soak:`, or a last Progress line saying
 * "verify only" / "Recommended known-red.json change". Returns the matching line, or undefined.
 */
export function gatedReason(text: string): string | undefined {
  const prog = PROGRESS_RE.exec(text);
  const body = prog ? text.replace(prog[0], '') : text;
  const hit = body.split('\n').find((l) => GATE_LINE.test(l));
  if (hit) return hit.trim().slice(0, 100);
  const last = prog ? (prog[1] as string).split('\n').map((l) => l.trim()).filter(Boolean).pop() : undefined;
  return last && VERIFY_ONLY.test(last) ? last.slice(0, 100) : undefined;
}

/** Progress lines `- DONE slice:` and `- OPEN slice:` (ideas/README.md): finished when at least one DONE line and no OPEN line. */
export function slicesFinished(text: string): boolean {
  const m = /^##\s+Progress\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(text);
  const lines = m ? (m[1] as string).split('\n') : [];
  return lines.some((l) => /^\s*[-*]\s*DONE slice:/i.test(l)) && !hasOpenSlice(text);
}

/** `--next` lines for live claims: `in-flight <slug>: <keys> (<worktree>)`, one per slug, so a blocked candidate shows who holds what. */
export function inflightLines(claims: ReadonlyMap<string, { slug: string; worktree: string }>): string[] {
  const by = new Map<string, { keys: string[]; worktree: string }>();
  for (const [key, c] of claims) {
    const e = by.get(c.slug) ?? { keys: [], worktree: c.worktree };
    e.keys.push(key);
    by.set(c.slug, e);
  }
  return [...by].sort(([a], [b]) => a.localeCompare(b)).map(([slug, e]) => `in-flight ${slug}: ${(e.keys.filter((k) => !k.startsWith('slug:')).sort().join(',') || 'slug-only')} (${e.worktree})`);
}

/** A claim held from the main checkout is stale after this long (owner brief 2026-12-01). */
export const MAIN_CHECKOUT_CLAIM_MAX_MS = 6 * 3_600_000;
/** A claim whose branch is merged is only stale after this grace, so a fresh builder (branch still at an older main) is not released. */
export const MERGED_CLAIM_GRACE_MS = 30 * 60_000;

export interface StaleClaimProbe {
  exists: (path: string) => boolean;
  /** True when the worktree HEAD is an ancestor of main (nothing ahead of main). */
  mergedIntoMain: (worktree: string) => boolean;
  mainCheckout: string;
}

/** Why a claim is stale (worktree gone, branch merged with nothing ahead, or old main-checkout claim), or undefined when live. */
export function staleClaimReason(c: { worktree: string; since: number }, probe: StaleClaimProbe, now: number): string | undefined {
  if (!Number.isFinite(c.since)) return 'corrupt claim record (unparsable since)';
  if (!probe.exists(c.worktree)) return 'worktree path missing';
  const age = now - c.since;
  if (c.worktree === probe.mainCheckout) return age > MAIN_CHECKOUT_CLAIM_MAX_MS ? `held from the main checkout for over ${String(MAIN_CHECKOUT_CLAIM_MAX_MS / 3_600_000)} h` : undefined;
  if (age > MERGED_CLAIM_GRACE_MS && probe.mergedIntoMain(c.worktree)) return 'branch merged into main, no commits ahead';
  return undefined;
}

/** Splits claims into live ones and `stale-claim <slug>: <reason>` lines (one per slug). */
export function splitStaleClaims<C extends { slug: string; worktree: string; since: number }>(
  claims: ReadonlyMap<string, C>, probe: StaleClaimProbe, now: number,
): { live: Map<string, C>; lines: string[]; stale: { slug: string; reason: string }[] } {
  const live = new Map<string, C>();
  const stale = new Map<string, string>();
  const merged = new Map<string, boolean>();
  const memo: StaleClaimProbe = { ...probe, mergedIntoMain: (w) => { const m = merged.get(w) ?? probe.mergedIntoMain(w); merged.set(w, m); return m; } };
  for (const [key, c] of claims) {
    const why = staleClaimReason(c, memo, now);
    if (why) stale.set(c.slug, why); else live.set(key, c);
  }
  const sorted = [...stale].sort(([a], [b]) => a.localeCompare(b));
  return { live, lines: sorted.map(([slug, why]) => `stale-claim ${slug}: ${why}`), stale: sorted.map(([slug, reason]) => ({ slug, reason })) };
}

/** `warn sim-mismatch <slug>` when the front matter `sim:` flag and a body `Sim-blocked: yes|no` line (or section) disagree. */
export function simMismatch(text: string): boolean {
  const fm = /^---\n([\s\S]*?)\n---/.exec(text)?.[1] ?? '';
  const sim = /^(?:[\w-]+:[^\n]*\|\s*)?sim:\s*(yes|no)\b/im.exec(fm)?.[1]?.toLowerCase();
  const body = fm ? text.slice(text.indexOf('\n---', 4) + 4) : text;
  const blocked = /^(?:##\s*Sim-blocked\s*\n+|Sim-blocked:\s*)\s*(yes|no)\b/im.exec(body)?.[1]?.toLowerCase();
  return sim !== undefined && blocked !== undefined && sim !== blocked;
}

export type Blocker = 'done' | 'done on unmerged branch' | 'running' | 'owner' | 'itch' | 'sim-held' | 'art' | 'backend' | `frozen (${string})`;
const BACKEND_RE = /\b(blocked on|needs|waits? for|requires)\b[^\n]{0,40}\bbackend\b/i;

/** Why a brainstorm idea is not launchable (first match), or undefined when nothing blocks it. */
export function blockerOf(i: IdeaFile, ctx: { isDone: (slug: string) => boolean | 'unmerged'; running: ReadonlySet<string>; simHold: boolean }): Blocker | undefined {
  const d = ctx.isDone(i.slug);
  if (d === 'unmerged') return 'done on unmerged branch';
  if (d || /^status:\s*done\b/m.test(i.text)) return 'done';
  if (ctx.running.has(i.slug)) return 'running';
  if (HELD_SLUG.test(i.slug) || HELD_STATUS.test(i.text) || OWNER_BLOCKED.test(i.text)) return 'owner';
  if (/\bitch\b/i.test(i.slug) || /^(blocked-by|status):[^\n]*\bitch\b/im.test(i.text)) return 'itch';
  const fz = frozenPath(i.text);
  if (fz) return `frozen (${fz})`;
  if (isSimBlocked(i.text) || (ctx.simHold && TOUCHES_SIM.test(i.text) && !/^sim:\s*no\b/m.test(i.text))) return 'sim-held';
  if (BACKEND_RE.test(i.text)) return 'backend';
  if (blockerKind(i.text, i.slug) === 'art') return 'art';
  return undefined;
}

/** `blocked <slug>: <reason>` lines for blocked ideas (a running one names the builder worktree holding the claim via `claimants`), sorted by slug, capped at `max` with a `+N more` footer. */
export function blockerLines(ideas: readonly IdeaFile[], ctx: Parameters<typeof blockerOf>[1] & { claimants?: ReadonlyMap<string, string> }, max = 40): string[] {
  const rows = ideas.flatMap((i) => {
    const g = gatedReason(i.text);
    if (g && !i.text.match(/^status:\s*done\b/m)) return [`gated ${i.slug}: ${g}`];
    const b = blockerOf(i, ctx);
    const who = b === 'running' ? ctx.claimants?.get(i.slug) : undefined;
    return b ? [`blocked ${i.slug}: ${b}${who ? `, claimed by ${who}` : ''}`] : [];
  }).sort();
  return rows.length > max ? [...rows.slice(0, max), `blocked +${String(rows.length - max)} more`] : rows;
}

export type BlockerKind = 'art' | 'owner' | 'relay' | 'sim' | 'none';
const RELAY_RE = /\bbackend\b|\brelay\b/i;
const OWNER_KIND_RE = /\bowner (playtest|approval|decision)\b|\bowner-gated\b/i;
const ART_KIND_RE = /\b(art session|art-gpu|art director)\b/i;

/** One-word kind for `--next` (first match): owner, relay (backend/relay session), art (art session or art class), sim, else none. */
export function blockerKind(text: string, slug = ''): BlockerKind {
  if (HELD_SLUG.test(slug) || HELD_STATUS.test(text) || OWNER_BLOCKED.test(text) || OWNER_KIND_RE.test(text)) return 'owner';
  if (RELAY_RE.test(text)) return 'relay';
  if (ART_KIND_RE.test(text) || classifyIdea(text) === 'art') return 'art';
  if (classifyIdea(text) === 'sim') return 'sim';
  return 'none';
}

/** Dirs scanned for modules no test imports (`pool:check --next` lists them as S test candidates). */
export const UNTESTED_DIRS = ['src/game', 'src/ui', 'tools/ci'] as const;
const isTestFile = (p: string): boolean => /\.(test|spec)\.ts$/.test(p);
/** A helper a test reaches through: imports made by these files count as imports by the tests that use them. */
const isHelperFile = (p: string): boolean => /(test-?kit|testing|support|helpers?)[^/]*\.ts$/.test(p) || p.startsWith('tests/');
const REEXPORT_RE = /export\s+(?:type\s+)?(?:\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*['"](\.{1,2}\/[^'"]*)['"]/g;
const IMPORT_RE = /(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]*)['"]/g;

function resolveImport(from: string, spec: string, files: ReadonlySet<string>): string | undefined {
  const parts = from.split('/').slice(0, -1);
  for (const seg of spec.split('/')) {
    if (seg === '..') parts.pop(); else if (seg !== '.') parts.push(seg);
  }
  const base = parts.join('/');
  return [base, `${base}.ts`, `${base}/index.ts`, base.replace(/\.js$/, '.ts')].find((c) => files.has(c));
}

/**
 * Pure: modules under UNTESTED_DIRS that no test imports, directly or through a test-kit/helper file (helpers are followed
 * transitively; ordinary modules reached stop the walk). `files` maps repo-relative .ts path -> source text.
 */
export function untestedModules(files: ReadonlyMap<string, string>): string[] {
  const known = new Set(files.keys());
  const tested = new Set<string>();
  const seen = new Set<string>();
  const queue = [...known].filter(isTestFile);
  for (const t of queue) seen.add(t);
  while (queue.length) {
    const cur = queue.pop() as string;
    for (const m of (files.get(cur) ?? '').matchAll(IMPORT_RE)) {
      const dep = resolveImport(cur, m[1] as string, known);
      if (!dep) continue;
      tested.add(dep);
      if (isHelperFile(dep) && !seen.has(dep)) { seen.add(dep); queue.push(dep); }
    }
  }
  // A module re-exported by a tested module (`export ... from`) is covered; follow chains of re-exports.
  const reexp = [...tested];
  while (reexp.length) {
    const cur = reexp.pop() as string;
    for (const m of (files.get(cur) ?? '').matchAll(REEXPORT_RE)) {
      const dep = resolveImport(cur, m[1] as string, known);
      if (dep && !tested.has(dep)) { tested.add(dep); reexp.push(dep); }
    }
  }
  for (const p of known) {
    const m = /^(.*?)\.(?:dom\.)?(?:test|spec)\.ts$/.exec(p);
    if (m && known.has(`${m[1] as string}.ts`)) tested.add(`${m[1] as string}.ts`);
  }
  const repoTests = [...known].filter((p) => /^tests\/repo\/.*\.test\.ts$/.test(p));
  const repoText = repoTests.map((p) => files.get(p) ?? '').join('\n');
  const covered = (p: string): boolean => {
    const base = (p.split('/').pop() as string).replace(/\.ts$/, '');
    if (tested.has(p) || tested.has(p.replace(/\.ts$/, '-pure.ts'))) return true;
    if (repoTests.some((t) => (t.split('/').pop() as string).includes(base))) return true;
    if (new RegExp(`(?<![\\w-])${base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w-])`).test(repoText)) return true;
    const src = files.get(p) ?? '';
    return !/^export\s+(?:async\s+)?(?:const|let|var|function|class|enum|default|\{|\*)/m.test(src); // script wrapper or types-only
  };
  return [...known].filter((p) => UNTESTED_DIRS.some((d) => p.startsWith(`${d}/`))
    && !isTestFile(p) && !isHelperFile(p) && !p.endsWith('.d.ts') && !p.endsWith('/index.ts') && !covered(p)).sort();
}

/** Reads every .ts under src, tests and tools (skips node_modules and dot dirs). */
export function readTsTree(top: string): Map<string, string> {
  const out = new Map<string, string>();
  const walk = (rel: string): void => {
    for (const e of readdirSync(join(top, rel), { withFileTypes: true })) {
      const r = `${rel}/${e.name}`;
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      if (e.isDirectory()) walk(r);
      else if (e.name.endsWith('.ts')) out.set(r, readFileSync(join(top, r), 'utf8'));
    }
  };
  for (const d of ['src', 'tests', 'tools']) if (existsSync(join(top, d))) walk(d);
  return out;
}

export const UNTESTED_CAP = 15;
/** Output lines for `--next`: `untested <path> [small]`, capped, with a trailing count when truncated. */
export function untestedLines(paths: readonly string[], all = false): string[] {
  const out = (all ? paths : paths.slice(0, UNTESTED_CAP)).map((p) => `untested ${p} [small]`);
  if (!all && paths.length > UNTESTED_CAP) out.push(`untested: ${String(paths.length - UNTESTED_CAP)} more`);
  return out;
}

/** Stale-ideas summary: one line for the merged-but-unmoved ideas, printed first by `--next`; undefined when there are none. */
export function staleIdeasLine(slugs: readonly string[]): string | undefined {
  if (slugs.length === 0) return undefined;
  return `stale-ideas ${String(slugs.length)}: ${slugs.join(', ')} (merged, run idea:move <slug> done)`;
}

/** Ready-to-run fix for the merged-but-unmoved ideas: one `idea:move <slug> done` chain; undefined when none. */
export function staleFixLine(slugs: readonly string[]): string | undefined {
  if (slugs.length === 0) return undefined;
  return `fix: ${slugs.map((s) => `corepack pnpm -s idea:move ${s} done`).join(' && ')}`;
}

/** Held-done summary: ideas whose done file sits on an unmerged branch (`<slug>` + the branch name), one line printed after the stale-ideas line; undefined when none. */
export function heldDoneLine(held: readonly { slug: string; branch: string }[]): string | undefined {
  if (held.length === 0) return undefined;
  const short = (b: string): string => (b.startsWith('worktree-agent-') ? b.slice('worktree-agent-'.length, 'worktree-agent-'.length + 8) : b);
  return `held-done ${String(held.length)}: ${held.map((h) => `${h.slug} (${short(h.branch)})`).join(', ')}`;
}

/** `--next` print order: the stale-ideas summary (when any), the held-done summary (when any), candidate lines, then blocked/blocked-by lines, then summary (parallel cap, hidden, in-flight), then the rest. Line text is unchanged. */
export function orderNextLines(g: { candidates: string; blocked: readonly string[]; summary: readonly string[]; rest: readonly string[]; stale?: string; held?: string }): string[] {
  return [...(g.stale ? [g.stale] : []), ...(g.held ? [g.held] : []), g.candidates, ...g.blocked, ...g.summary, ...g.rest];
}
