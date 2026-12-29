/**
 * Coordinator state files in `<git common dir>/tte-gate/coord/` (shared by all worktrees, no host data). One writer each:
 *   queue.md  merge-queue / coordinator : `- [ ] <branch> | <id> | risk:core|golden|normal | wt:<path> | head:<sha> | gate:fast|none | added:<iso>`
 *                                          merged rows read `- [x] ... | merged:<sha>`
 *   live.md   launcher                  : `| agent id | worktree | E2E_PORT | idea | model | started | last-output | state |`
 *   ready.md  queue filler / coordinator: `- <slug> | size:S|M|L | files:a,b | shared:a,b | sim:yes|no | probe:a,b`
 * Writes are tmp + rename. `pnpm coord:show` prints all three plus the PC gate status. Reads never throw (missing = empty).
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { acquireLease, releaseLease } from './lease';
import { basename, dirname, join, resolve } from 'node:path';
import { pidAlive, readOwner } from './browser-slot';
import { parseWorktrees, unfinishedText } from './coord-worktrees';
import { waitingPcJobsText } from './coord-pc-jobs';
import { waitingOnGateText } from './coord-waiting-gate';
import { readRuns } from './run-ledger';
import { dropSeenNotes, markMergedNotes, pruneReadyFile, realPruneGit } from './coord-ready-notes';
import { branchGateText } from './coord-branch-gate';
import { queueReadyText, realQueueReadyIo } from './coord-queue-ready';
import { LEDGER_PATH, rollUp, specOf, type Ledger } from './flake-ledger';
import { formatStalled, parseBuilderWorktrees, stalledBuilders, type WtGit } from './stalled-builders';
import { lockHolder, lockPath } from './gate-locks';
import { lockHolderSummary, lockRootFor, MERGE_LOCK } from './merge-queue-pure';
import { claimAgeText, readClaims, SIM_CLAIM_MAX_MS, type Claim } from './pool-check';
import { liveNoticesText } from './red-superseded';
import { loadavg } from 'node:os';
import { depthLine, queueDepth } from './pool-queue-depth';
import { ledgerPath, readLedger, unseen, unseenText } from './pc-run-ledger';
import { osLocalMinutes } from './os-local-clock';
import { overdueText } from './pc-channel-overdue';
import { ageText, describeStatus, validateStatus } from './nightly-status';
import { parseRedmainStatus } from './redmain-fix-logic';
import { failedListing, unqueuedText } from './unqueued-branches';
import { blockingSleep } from '../sleep';

const COORD_FILES = ['queue.md', 'live.md', 'ready.md'] as const;
type CoordFile = (typeof COORD_FILES)[number];
/** `UNREADABLE: <msg>` for an error other than a missing file (ENOENT), else undefined: a corrupt state file must never read as all-clear. */
export function unreadableMsg(e: unknown): string | undefined {
  if ((e as { code?: string } | null)?.code === 'ENOENT') return undefined;
  return `UNREADABLE: ${e instanceof Error ? e.message : String(e)}`;
}

export const LIVE_STALE_MS = 15 * 60_000;

export interface QueueRow { done: boolean; branch: string; id: string; risk: string; wt: string; head: string; gate: string; added: string; merged?: string }
export interface LiveRow { agent: string; worktree: string; port: string; idea: string; model: string; started: string; lastOutput: string; state: string }
export interface ReadyRow { slug: string; size: string; files: string[]; shared: string[]; sim: boolean; probe: string[] }

const cut = (s: string): string[] => s.split('|').map((p) => p.trim());
const val = (parts: readonly string[], key: string): string => parts.find((p) => p.startsWith(`${key}:`))?.slice(key.length + 1).trim() ?? '';
const list = (s: string): string[] => s.split(',').map((x) => x.trim()).filter(Boolean);

export function formatQueue(rows: readonly QueueRow[]): string {
  return rows.map((r) => `- [${r.done ? 'x' : ' '}] ${[r.branch, r.id, `risk:${r.risk}`, `wt:${r.wt}`, `head:${r.head}`, `gate:${r.gate}`, `added:${r.added}`, ...(r.merged ? [`merged:${r.merged}`] : [])].join(' | ')}`).join('\n') + (rows.length ? '\n' : '');
}
export function parseQueue(text: string): QueueRow[] {
  const out: QueueRow[] = [];
  for (const line of text.split('\n')) {
    const m = /^- \[( |x)\] (.+)$/.exec(line);
    if (!m) continue;
    const p = cut(m[2] as string);
    if (!p[0]) continue;
    const merged = val(p, 'merged');
    out.push({ done: m[1] === 'x', branch: p[0], id: p[1] ?? '', risk: val(p, 'risk') || 'normal', wt: val(p, 'wt'), head: val(p, 'head'), gate: val(p, 'gate') || 'none', added: val(p, 'added'), ...(merged ? { merged } : {}) });
  }
  return out;
}

export function formatLive(rows: readonly LiveRow[]): string {
  const head = '| agent id | worktree | E2E_PORT | idea | model | started | last-output | state |\n|---|---|---|---|---|---|---|---|\n';
  return head + rows.map((r) => `| ${[r.agent, r.worktree, r.port, r.idea, r.model, r.started, r.lastOutput, r.state].join(' | ')} |`).join('\n') + (rows.length ? '\n' : '');
}
export function parseLive(text: string): LiveRow[] {
  const out: LiveRow[] = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('|') || /^\|[-| ]+\|$/.test(line) || line.startsWith('| agent id')) continue;
    const p = cut(line.replace(/^\||\|$/g, ''));
    if (p.length < 8 || !p[0]) continue;
    out.push({ agent: p[0], worktree: p[1] ?? '', port: p[2] ?? '', idea: p[3] ?? '', model: p[4] ?? '', started: p[5] ?? '', lastOutput: p[6] ?? '', state: p[7] ?? '' });
  }
  return out;
}
/** Rows whose last-output time (ISO) is older than 15 min are orphans. Unparseable times count as orphans. */
export const orphanRows = (rows: readonly LiveRow[], now: number): LiveRow[] => rows.filter((r) => !(now - Date.parse(r.lastOutput) <= LIVE_STALE_MS));

export interface AbandonedClaim { slug: string; reason: string }
/** Claims older than 15 min whose slug has no live.md row (idea contains the slug) or only rows quiet for 15 min. */
export function abandonedClaims(claims: readonly Claim[], live: readonly LiveRow[], now: number): AbandonedClaim[] {
  const out: AbandonedClaim[] = [];
  for (const c of claims) {
    if (now - c.since <= LIVE_STALE_MS) continue;
    const rows = live.filter((r) => r.idea.includes(c.slug) || r.agent === c.slug);
    if (rows.length === 0) out.push({ slug: c.slug, reason: 'no running agent in live.md' });
    else if (orphanRows(rows, now).length === rows.length) out.push({ slug: c.slug, reason: 'agent output quiet for 15+ min' });
  }
  return out;
}
/** The sim claim held longer than SIM_CLAIM_MAX_MS, whatever its agent is doing. */
export function overtimeSimClaims(claims: readonly Claim[], now: number): AbandonedClaim[] {
  return claims.filter((c) => c.key === 'sim' && now - c.since > SIM_CLAIM_MAX_MS).map((c) => ({ slug: c.slug, reason: `sim claim held ${claimAgeText(now - c.since)}, over the ${claimAgeText(SIM_CLAIM_MAX_MS)} limit` }));
}
export const formatAbandoned = (rows: readonly AbandonedClaim[]): string => rows.length === 0 ? '(none)' : rows.map((r) => `${r.slug}  ${r.reason}  (release: pnpm pool:check --release ${r.slug})`).join('\n');

export const RELEASE_ABANDONED_HINT = 'release all safe ones (dry run, add --yes to apply): pnpm pool:check --release-abandoned';

function abandonedText(common: string, nowMs: number): string {
  try {
    const claims = [...readClaims(lockRootFor(common), nowMs).values()];
    const rows = [...overtimeSimClaims(claims, nowMs), ...abandonedClaims(claims, parseLive(readCoord(coordDir(common), 'live.md')), nowMs)];
    return formatAbandoned(rows) + (rows.length ? `\n${RELEASE_ABANDONED_HINT}` : '');
  } catch { return '(unavailable)'; }
}

/** cpu-slot queue: live holders (`cpu-slot*` locks) and waiters (`cpu-wait-<pid>` tickets) under <common>/tte-cpu-slots, with slug (worktree dir) and age. */
export function cpuSlotText(common: string, nowMs: number, alive: (pid: number) => boolean = pidAlive): string {
  const root = join(common, 'tte-cpu-slots');
  let names: string[];
  try { names = readdirSync(root); } catch (e) { return unreadableMsg(e) ?? 'holders 0, waiting 0'; }
  const rows = (re: RegExp): string[] => names.flatMap((n) => {
    const o = re.test(n) ? readOwner(join(root, n)) : undefined;
    return o && alive(o.pid) ? [`${n.replace(/\.lock$/, '')} ${basename(o.cwd)} ${String(Math.max(0, Math.round((nowMs - o.startedAt) / 60_000)))}m`] : [];
  });
  const held = rows(/^cpu-slot[\w-]*\.lock$/);
  const wait = rows(/^cpu-wait-\d+\.lock$/);
  return [`holders ${String(held.length)}, waiting ${String(wait.length)}`, ...held.map((x) => `  held: ${x}`), ...wait.map((x) => `  wait: ${x}`)].join('\n');
}

/** Merge-queue runner: the branch holding the merge lock (cmd `merge:queue <branch>`; live pid only) plus unmerged queue.md rows. Never throws. */
export function mergeRunnerText(common: string, nowMs: number, alive: (pid: number) => boolean = pidAlive): string {
  let now = '(none)';
  try {
    const owner = join(lockPath(lockRootFor(common), MERGE_LOCK), 'owner.json');
    try { JSON.parse(readFileSync(owner, 'utf8')); } catch (e) { if ((e as { code?: string } | null)?.code !== 'ENOENT') throw e; }
    const h = lockHolder({ root: lockRootFor(common) }, MERGE_LOCK);
    if (h && alive(h.pid)) {
      const branch = /^merge:queue (\S+)/.exec(h.cmd)?.[1];
      now = `${branch ?? h.cmd} (pid ${String(h.pid)}, ${(lockHolderSummary(h, nowMs) ?? '').replace(/^.*? held /, 'held ')})`;
    }
  } catch { now = '(lock unreadable)'; }
  const waiting = parseQueue(readCoord(coordDir(common), 'queue.md')).filter((r) => !r.done).map((r) => r.branch);
  return `merging: ${now}\nqueued: ${waiting.length ? waiting.join(', ') : '(none)'}`;
}

export function formatReady(rows: readonly ReadyRow[]): string {
  return rows.map((r) => `- ${[r.slug, `size:${r.size}`, `files:${r.files.join(',')}`, `shared:${r.shared.join(',')}`, `sim:${r.sim ? 'yes' : 'no'}`, `probe:${r.probe.join(',')}`].join(' | ')}`).join('\n') + (rows.length ? '\n' : '');
}
export function parseReady(text: string): ReadyRow[] {
  const out: ReadyRow[] = [];
  for (const line of text.split('\n')) {
    if (!line.startsWith('- ')) continue;
    const p = cut(line.slice(2));
    if (!p[0] || p[0].includes(':')) continue;
    out.push({ slug: p[0], size: val(p, 'size') || 'S', files: list(val(p, 'files')), shared: list(val(p, 'shared')), sim: val(p, 'sim') === 'yes', probe: list(val(p, 'probe')) });
  }
  return out;
}

export const coordDir = (gitCommonDir: string): string => join(gitCommonDir, 'tte-gate', 'coord');

export function readCoord(dir: string, name: CoordFile): string {
  try { return readFileSync(join(dir, name), 'utf8'); } catch { return ''; }
}
/** Coord write lease: held for one tmp+rename only, so the hard cap is short; a dead holder is reclaimed at once. */
export const COORD_LEASE = 'coord-state';
export const COORD_LEASE_TTL_MS = 30_000;
export const COORD_WAIT_MS = 10_000;

/** Runs fn under the coord lease (waits up to waitMs, synchronously; throws when it stays held). Release is token-checked, in finally. Reclaims append to coord-state-lease.log. */
export function withCoordLease<T>(dir: string, fn: () => T, waitMs: number = COORD_WAIT_MS): T {
  const locks = join(dirname(dir), 'locks');
  const log = (line: string): void => {
    try { appendFileSync(join(locks, 'coord-state-lease.log'), `${new Date().toISOString()} ${line}\n`); } catch { /* logging never blocks a write */ }
  };
  const end = Date.now() + waitMs;
  for (;;) {
    const held = acquireLease(locks, COORD_LEASE, { ttlHard: COORD_LEASE_TTL_MS, heartbeatMs: COORD_LEASE_TTL_MS / 3, log });
    if (held) {
      try { return fn(); } finally { releaseLease(held.lease); }
    }
    if (Date.now() >= end) throw new Error(`coord-state: lease held by another process for over ${String(waitMs)} ms`);
    blockingSleep(25);
  }
}

/** Atomic write (tmp + rename) under the coord lease. Only the three known file names are accepted. */
export function writeCoord(dir: string, name: CoordFile, content: string, waitMs?: number): void {
  if (!COORD_FILES.includes(name)) throw new Error(`unknown coord file ${name}`);
  mkdirSync(dir, { recursive: true });
  withCoordLease(dir, () => {
    const tmp = join(dir, `.${name}.${String(process.pid)}.tmp`);
    writeFileSync(tmp, content);
    renameSync(tmp, join(dir, name));
  }, waitMs);
}

/** `NOT PUSHED: <reason>` when the latest nightly ended without a push (same reasons as the morning report); one line, never throws. */
export function nightlyLine(common: string, nowMs: number): string {
  const line = rawNightlyLine(common, nowMs);
  if (!line.startsWith('NOT PUSHED')) return line;
  const o = originInfo(common);
  const raw = readJson(common, 'nightly-status.json');
  if (raw instanceof Error) return `${raw.message} (nightly-status.json)`;
  const st = validateStatus(raw);
  if (!o || !st) return line;
  const fin = Date.parse(st.finishedAt || st.startedAt);
  if (!(o.movedMs > fin) && !o.contains(st.sha)) return line;
  const night = st.state === 'pass' ? 'the nightly itself passed' : st.state === 'red' ? 'the nightly itself was red' : `the nightly was ${st.state}`;
  return `pushed since (${o.sha.slice(0, 7)}, ${new Date(o.movedMs).toISOString()}); status stale (${ageText(st, nowMs)}, ${night}); was: ${line}`;
}
/** Parsed JSON; undefined when the file is missing (ENOENT); an Error whose message is `UNREADABLE: ...` for any other failure (corrupt file). */
function readJson(common: string, f: string): unknown {
  try { return JSON.parse(readFileSync(join(common, 'tte-gate', f), 'utf8')) as unknown; } catch (e) { const u = unreadableMsg(e); return u ? new Error(u) : undefined; }
}
/** Local origin/main only (never fetches): tip sha, last move time (reflog, else commit time), ancestry test. */
function originInfo(common: string): { sha: string; movedMs: number; contains: (sha: string) => boolean } | undefined {
  const git = (...a: string[]): string => execFileSync('git', ['--git-dir', common, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 3000 }).trim();
  try {
    const sha = git('rev-parse', 'refs/remotes/origin/main');
    let movedMs = Number(git('log', '-1', '--format=%ct', sha)) * 1000;
    try {
      const m = / (\d{9,}) [+-]\d{4}\t/.exec(readFileSync(join(common, 'logs/refs/remotes/origin/main'), 'utf8').trimEnd().split('\n').pop() ?? '');
      if (m) movedMs = Number(m[1]) * 1000;
    } catch { /* no reflog */ }
    const contains = (c: string): boolean => { try { git('merge-base', '--is-ancestor', c, sha); return true; } catch { return false; } };
    return { sha, movedMs, contains };
  } catch { return undefined; }
}
function rawNightlyLine(common: string, nowMs: number): string {
  const gate = join(common, 'tte-gate');
  try { JSON.parse(readFileSync(join(gate, 'nightly-status.json'), 'utf8')); } catch (e) { const u = unreadableMsg(e); if (u) return `${u} (nightly-status.json)`; }
  for (const f of ['nightly-push-status.json', 'nightly-fix-status.json']) {
    try { JSON.parse(readFileSync(join(gate, f), 'utf8')); } catch (e) { const u = unreadableMsg(e); if (u) return `${u} (${f})`; }
  }
  const read = (f: string): unknown => { try { return JSON.parse(readFileSync(join(gate, f), 'utf8')) as unknown; } catch { return undefined; } };
  const st = validateStatus(read('nightly-status.json'));
  if (!st) return '(no nightly status)';
  const push = read('nightly-push-status.json') as { sha?: string; pushed?: boolean; blockers?: string[] } | undefined;
  const fix = read('nightly-fix-status.json') as { sha?: string; pushed?: boolean; pushedSha?: string; state?: string; blockers?: string[] } | undefined;
  const p = push && push.sha === st.sha ? push : undefined;
  const f = fix && fix.sha === st.sha ? fix : undefined;
  const short = st.sha.slice(0, 7);
  if (p?.pushed || f?.pushed || f?.pushedSha) return `pushed ${short} to origin/main`;
  if (st.state === 'pending') return describeStatus(st, nowMs)[0] ?? '';
  const why = p?.blockers?.[0] ?? f?.blockers?.[0] ?? (f ? `fix loop ended ${String(f.state)}` : st.state === 'pass' ? 'push not recorded yet' : st.state === 'red' ? 'red night, nothing classified yet' : `nightly e2e is ${st.state}`);
  return `NOT PUSHED: ${why} (${short})`;
}

/** `== flake ==` body: the 3 specs with the lowest pass rate (ties: more runs first), `spec  pass/runs  last-run date`. */
export function flakeBlock(ledger: Ledger): string {
  const last = new Map<string, string>();
  for (const [k, e] of Object.entries(ledger)) {
    const s = specOf(k);
    if (e.lastRun > (last.get(s) ?? '')) last.set(s, e.lastRun);
  }
  const rows = rollUp(ledger).filter((r) => r.runs > 0).sort((a, b) => a.passes / a.runs - b.passes / b.runs || b.runs - a.runs || (a.spec < b.spec ? -1 : 1));
  if (rows.length === 0) return 'no flake data';
  return rows.slice(0, 3).map((r) => `${r.spec}  ${String(r.passes)}/${String(r.runs)}  ${(last.get(r.spec) ?? '').slice(0, 10)}`).join('\n');
}

/** `== pc runs ==` body: unseen ledger rows (read-only; ack with `tsx tools/ci/pc-run-ledger.ts unseen --ack`). */
export function pcRunsText(common: string): string {
  try { return unseenText(unseen(ledgerPath(common))); } catch { return '(unavailable)'; }
}

/** `== pc channel ==` body: `pc-run OVERDUE ...` lines, or `(on time)`. Main's commit time comes from `git log` on the common dir. */
export function pcOverdueText(common: string, nowMs: number, localMinutes: number | undefined = Math.abs(nowMs - Date.now()) < 120_000 ? osLocalMinutes() : undefined): string {
  try {
    let mainMovedMs: number | undefined;
    let mainCommitsMs: number[] = [];
    let unknownMain = false;
    try {
      const cts = execFileSync('git', ['--git-dir', common, 'log', '-n', '100', '--format=%ct', 'main'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().split('\n').map(Number).filter((n) => Number.isFinite(n) && n > 0);
      mainCommitsMs = cts.map((n) => n * 1000);
      mainMovedMs = mainCommitsMs[0];
    } catch { unknownMain = true; }
    const text = overdueText({ nowMs, ...(localMinutes === undefined ? {} : { localMinutes }), mainMovedMs, mainCommitsMs, runs: readLedger(ledgerPath(common)) });
    if (unknownMain) return [text, '(main time unknown: gate overdue rule skipped)'].filter(Boolean).join('\n');
    return text || '(on time)';
  } catch { return '(unavailable)'; }
}

/** `== slo ==` body: one line per non-ok finding of tte-gate/slo-status.json (written by `pnpm slo:check`), or `(ok)`. */
export function sloText(common: string): string {
  try {
    const st = JSON.parse(readFileSync(join(common, 'tte-gate', 'slo-status.json'), 'utf8')) as unknown;
    const bad_ = 'UNREADABLE: slo-status.json has no findings array';
    if (typeof st !== 'object' || st === null || Array.isArray(st)) return bad_;
    const rec = st as { at?: unknown; findings?: unknown };
    if (!Array.isArray(rec.findings)) return bad_;
    if (!rec.findings.every((f: unknown) => typeof f === 'object' && f !== null && typeof (f as { level?: unknown }).level === 'string' && typeof (f as { stage?: unknown }).stage === 'string')) return bad_;
    const findings = rec.findings as { stage: string; missed: number; level: string; cause: string; next: string; acked?: boolean }[];
    const at = typeof rec.at === 'string' ? rec.at : undefined;
    const bad = findings.filter((f) => f.level !== 'ok');
    if (bad.length === 0) return `(ok, checked ${at ?? '?'})`;
    return bad.map((f) => `SLO ${f.level.toUpperCase()} ${f.stage} x${String(f.missed)}${f.acked ? ' (acked)' : ''}: ${f.cause}; next: ${f.next}`).join('\n');
  } catch (e) {
    const u = unreadableMsg(e);
    return u ? `${u} (slo-status.json)` : '(no slo status: run pnpm slo:check)';
  }
}

function flakeText(ledgerPath: string): string {
  try { return flakeBlock(JSON.parse(readFileSync(ledgerPath, 'utf8')) as Ledger); } catch (e) { return unreadableMsg(e) ?? 'no flake data'; }
}

/** A non-idle redmain state not updated for this long is marked STALE (the fixer ticks every 10 min; same 4 h as slot ages). */
export const REDMAIN_STALE_MS = 4 * 3600_000;

/** `== redmain ==` body: state, tested sha, rounds, reason and age of tte-gate/redmain-status.json; `(none)` when missing, `UNREADABLE: <msg>` when corrupt. */
export function redmainText(common: string, nowMs: number): string {
  let raw: string;
  try { raw = readFileSync(join(common, 'tte-gate', 'redmain-status.json'), 'utf8'); } catch (e) { return unreadableMsg(e) ?? '(none)'; }
  try {
    const json = JSON.parse(raw) as unknown;
    if (typeof json !== 'object' || json === null || Array.isArray(json) || (json as { schema?: unknown }).schema !== 1) return 'UNREADABLE: redmain-status.json has a missing or unknown schema';
    const rm = parseRedmainStatus(json);
    const t = Date.parse(rm.updatedAt);
    const age = Number.isFinite(t) ? `${String(Math.max(0, Math.round((nowMs - t) / 60_000)))}m ago` : 'age unknown';
    const stale = rm.state !== 'idle' && Number.isFinite(t) && nowMs - t > REDMAIN_STALE_MS ? 'STALE ' : '';
    return `${stale}${rm.state}${rm.tested ? ` tested ${rm.tested.slice(0, 7)}` : ''} rounds ${String(rm.rounds)}${rm.reason ? `: ${rm.reason}` : ''} (updated ${age})`;
  } catch (e) { return `UNREADABLE: ${e instanceof Error ? e.message : String(e)}`; }
}

/** True when `branch` is an ancestor of main; false (keep the note) on any git failure or unknown branch. */
function mergedIntoMain(common: string, branch: string): boolean {
  try { execFileSync('git', ['merge-base', '--is-ancestor', branch, 'main'], { cwd: common, stdio: 'ignore' }); return true; } catch { return false; }
}

/** Gitignored state file of rejection notes already printed (`all` ignores it and shows every note). */
export interface RejectionSeen { file: string; all: boolean }
export const rejectionSeenFile = (common: string): string => join(dirname(common), '.scratch', 'coord-rejections-seen.json');
function readSeenKeys(file: string): Set<string> {
  try { const j = JSON.parse(readFileSync(file, 'utf8')) as unknown; return new Set(Array.isArray(j) ? j.filter((x): x is string => typeof x === 'string') : []); } catch { return new Set(); }
}
function writeSeenKeys(file: string, keys: readonly string[]): void {
  try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(keys.slice(-500))); } catch { /* advisory */ }
}

export function showCoord(common: string, nowMs = Date.now(), ledgerPath = LEDGER_PATH, unfinished: (cwd: string) => string = unfinishedText, isAncestor: (branch: string) => boolean = (b) => mergedIntoMain(common, b), rejections?: RejectionSeen): string {
  const dir = coordDir(common);
  const parts = COORD_FILES.map((n) => {
    let body = readCoord(dir, n).trimEnd();
    if (n === 'ready.md') {
      body = markMergedNotes(body, isAncestor);
      if (rejections && !rejections.all) {
        const seen = readSeenKeys(rejections.file);
        const r = dropSeenNotes(body, seen);
        body = r.text + (r.hidden ? `\n(${String(r.hidden)} rejection note(s) already shown; --all shows them again)` : '');
        if (r.fresh.length) writeSeenKeys(rejections.file, [...seen, ...r.fresh]);
      }
    }
    return `== ${n} ==\n${body || '(empty)'}`;
  });
  const pc = join(common, 'tte-gate', 'pc-gate-status.json');
  let status = '(none)';
  if (existsSync(pc)) {
    try { status = JSON.stringify(JSON.parse(readFileSync(pc, 'utf8'))); } catch { status = '(unreadable)'; }
  }
  return `== red notices ==\n${liveNoticesText(join(common, 'tte-gate'))}\n\n${parts.join('\n\n')}\n\n== pc runs ==\n${pcRunsText(common)}\n\n== pc channel ==\n${pcOverdueText(common, nowMs)}\n\n== redmain ==\n${redmainText(common, nowMs)}\n\n== slo ==\n${sloText(common)}\n\n== merge runner ==\n${mergeRunnerText(common, nowMs)}\n\n== pc-gate-status ==\n${status}\n\n== nightly ==\n${nightlyLine(common, nowMs)}\n\n== flake ==\n${flakeText(ledgerPath)}\n\n== cpu-slot ==\n${depthLine(queueDepth(join(common, 'tte-cpu-slots')), loadavg()[0] ?? 0)}\n${cpuSlotText(common, nowMs)}\n\n== abandoned claims ==\n${abandonedText(common, nowMs)}\n\n== unfinished builders ==\n${unfinished(common)}\n`;
}

/** `== ready prune ==` body: drops stale resolve rows from ready.md (bounded, see coord-ready-notes); '' when none. Never throws. */
export function readyPruneText(common: string): string {
  const dir = coordDir(common);
  try { return pruneReadyFile(dir, realPruneGit(common), (fn) => withCoordLease(dir, fn)); } catch { return '(unavailable)'; }
}

const git = (cwd: string, ...args: string[]): string => execFileSync('git', args, { cwd, encoding: 'utf8' });
const realGit: WtGit = {
  dirtyCount: (p) => git(p, 'status', '--porcelain').split('\n').filter(Boolean).length,
  aheadOfMain: (p) => Number(git(p, 'rev-list', '--count', 'main..HEAD').trim()),
};

function stalledText(): string {
  try { return formatStalled(stalledBuilders(parseBuilderWorktrees(git('.', 'worktree', 'list', '--porcelain')), realGit)); } catch { return '(unavailable)'; }
}

function queueReadyBlock(): string {
  try { return queueReadyText(parseWorktrees(git('.', 'worktree', 'list', '--porcelain')), realQueueReadyIo((c, a) => git(c, ...a))); } catch { return '(unavailable)'; }
}

function waitingPcJobsBlock(common: string): string {
  try { return waitingPcJobsText(parseWorktrees(git('.', 'worktree', 'list', '--porcelain')), readRuns(join(common, 'tte-gate'))); } catch { return '(unavailable)'; }
}

function waitingOnGateBlock(): string {
  try { return waitingOnGateText(parseWorktrees(git('.', 'worktree', 'list', '--porcelain'))); } catch { return '(unavailable)'; }
}

if (process.argv[1]?.endsWith('coord-state.ts')) {
  try {
    const unknownArgs = process.argv.slice(2).filter((a) => a !== '--all' && a !== '--failed');
    if (unknownArgs.length) {
      console.error(`usage: coord-state.ts [--all] [--failed] (unknown flag: ${unknownArgs.join(' ')})`);
      process.exit(2);
    }
    if (process.argv.includes('--failed')) {
      process.stdout.write(`${failedListing()}\n`);
      process.exit(0);
    }
    const common = resolve(execFileSync('git', ['rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim());
    const pruned = readyPruneText(common); // before showCoord, so the printed ready.md is the pruned one
    if (pruned) process.stdout.write(`== ready prune ==\n${pruned}\n\n`);
    process.stdout.write(showCoord(common, Date.now(), LEDGER_PATH, unfinishedText, (b) => mergedIntoMain(common, b), { file: rejectionSeenFile(common), all: process.argv.includes('--all') }));
    process.stdout.write(`\n== stalled builders ==\n${stalledText()}\n`);
    process.stdout.write(`\n== waiting on gate ==\n${waitingOnGateBlock()}\n`);
    process.stdout.write(`\n== waiting pc jobs ==\n${waitingPcJobsBlock(common)}\n`);
    process.stdout.write(`\n== branch gates ==\n${branchGateText('.')}\n`);
    process.stdout.write(`\n== queue-ready ==\n${queueReadyBlock()}\n`);
    process.stdout.write(`\n${unqueuedText()}\n`);
  } catch { /* never fail a session start */ }
}
