/**
 * `pnpm nightly:diagnose`: when the night is NOT PUSHED, print a ready-to-launch builder brief and exit 20 ("needs fix"); exit 0 when fine;
 * exit 21 when the night is NOT PUSHED but its brief was already launched (marker set), so later ticks do not relaunch it;
 * exit 22 (unavailable) when git itself failed: state unknown, treat as not run, report it, never as fine, launch no brief.
 * Exit 22 also when any status file exists but is unreadable (corrupt JSON, or valid JSON of the wrong shape: null, array, no boolean `pushed`, no parseable `finishedAt`) and the verdict would otherwise be 0, at any hour: a silent
 * unreadable status is a red (one `RED nightly:diagnose: status unreadable <file>: <error>` stderr line per file). 20/21 keep their code.
 * A night is pushed when ANY of its status files (fix or push) says pushed:true or has a pushedSha. Otherwise it is NOT PUSHED when a status
 * has pushed:false and there is something to push (main ahead of origin/main, or untestedLocal > 0), or when there is no status at all, it is
 * past MISSED_PUSH_CHECK_HOUR (05:00 local) and origin/main (reflog) has not moved since the 02:00 slot while main is ahead.
 * A red collected night (nightly-status.json, unrecorded failures) with no fix/push status or origin/main move at/after it is NOT PUSHED at any hour; its marker carries a signature of the failures, so changed failures re-brief.
 * `--mark` writes the once-per-night marker (tte-gate/nightly-diagnose.json) after the tick launched the builder.
 * Pure core below (no fs, git or clock); the CLI at the bottom is thin. Slots use local wall-clock time (setHours), so a DST change
 * keeps the slot at 02:00 local.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCK_STALE_MS } from './nightly-fix-logic-schedule';
import { osOffsetMin, shiftLocal } from './pc-gate-logic';
import { osLocalMinutes } from './os-local-clock';
import { describePcGate, pcGateNote, supersedingGreen, type IsAncestor, type PcGateNote, type PushBlockRow } from './nightly-pc-gate';
import { LEDGER_FILE, readLedger } from './pc-run-ledger';
import { loadLedger, pcRows } from './nightly-push-source';
import { lockDead, parseLockPid } from './nightly-lock';
import { redact } from './redact';

export const EXIT_NEEDS_FIX = 20;
export const EXIT_MARKED = 21;
/** git itself failed, so the night could not be judged (not the same as fine). */
export const EXIT_UNAVAILABLE = 22;
/** Local hour from which "origin/main unchanged since the 02:00 slot while main is ahead" counts as a missed push (owner 2026-11-30). */
export const MISSED_PUSH_CHECK_HOUR = 5;
export const PUSH_SLOT_HOUR = 2;
/** A fix-loop lock older than the fix loop's own stale limit (LOCK_STALE_MS, 12 h, as acquireLock) is stale and no longer suppresses the alarm. */
export const LOCK_MAX_AGE_MS = LOCK_STALE_MS;
/** Held = the lock exists and is not dead: holder pid gone, past 07:00 plus margin, or older than LOCK_MAX_AGE_MS all count as dead (nightly-lock.ts). */
export const lockHeld = (mtimeMs: number | undefined, nowMs: number, pid?: number, isAlive?: (pid: number) => boolean, localOffsetMin = 0): boolean =>
  mtimeMs !== undefined && !lockDead({ startedMs: mtimeMs, nowMs, pid, isAlive, localOffsetMin });

export interface ResultLite {
  readonly file?: string;
  readonly title?: string;
  readonly outcome?: string;
  readonly reason?: string;
  readonly errorTail?: readonly string[];
}
/** The parts of nightly-{fix,push}-status.json used here (FailureResult is in nightly-fix-logic-types.ts). */
export interface StatusLite {
  readonly pushed: boolean;
  readonly finishedAt: string;
  readonly pushedSha?: string;
  readonly untestedLocal?: number;
  readonly blockers?: readonly string[];
  readonly gateTail?: readonly string[];
  readonly results?: readonly ResultLite[];
  /** PC gate note the push status carries (PushStatus.pcGate); label only. */
  readonly pcGate?: PcGateNote;
}
/** The parts of nightly-status.json (the collected e2e result) used here. */
export interface NightlyLite {
  readonly state: string;
  readonly sha: string;
  readonly finishedAt: string;
  readonly unrecorded: readonly { readonly file: string; readonly title: string }[];
}
/** Signature of a red collected night: sha plus the sorted unrecorded failures. A marker for another signature does not suppress the brief. */
export const nightlySig = (n: NightlyLite): string => `${n.sha}|${n.unrecorded.map((u) => `${u.file}::${u.title}`).sort().join(';')}`;
export interface DiagInput {
  /** nightly-status.json: the newest collected e2e result. A red one with unrecorded failures that no later fix/push status classified and no later push covered is NOT PUSHED (cause: unclassified red night). */
  readonly nightly?: NightlyLite;
  /** Signature stored in the marker (see nightlySig), if any. */
  readonly markerSig?: string;
  readonly now: Date;
  /** OS-minus-Node local shift in minutes (default 0): Node's ICU can disagree with the OS clock that launchd uses. */
  readonly localOffsetMin?: number;
  /** nightly-fix-status.json: its `pushedSha` means "reached origin/main". The night of each status is derived from finishedAt. */
  readonly fix?: StatusLite;
  /** nightly-push-status.json: `pushedSha` is written on every push status (also pushed:false), so only `pushed` counts. */
  readonly push?: StatusLite;
  /** When origin/main last moved (reflog of refs/remotes/origin/main); undefined when unknown. */
  readonly originMovedAt?: Date;
  readonly mainAhead: boolean;
  /** True only when the ahead count (origin/main..main) was read and is 0: nothing to push, so a pushed:false status is not a missed push (it stays a note). Unknown (no origin) leaves it unset. */
  readonly nothingToPush?: boolean;
  /** The fix loop holds its lock: interim pushed:false statuses are ignored. */
  readonly lockHeld?: boolean;
  /** Night key already marked, if any. */
  readonly marker?: string;
  readonly logPath: string;
  /** mtime (ms) of ~/.config/tte/claude-env, undefined when the file is missing. Newer than a status's finishedAt means the owner's fix has not had a run yet. */
  readonly claudeEnvMtimeMs?: number;
  /** PC gate note read from the PC status file; used when the push status carries none. Label only: never changes needsFix. */
  readonly pcGate?: PcGateNote;
  /** PC gate ledger rows plus an ancestor test: lets an "open PC gate red <sha>" blocker be recognised as superseded by a later green (then the action is a full e2e run, not a builder). */
  readonly gateRows?: readonly PushBlockRow[];
  readonly isAncestor?: IsAncestor;
  /** Status files that exist but failed to parse (file name plus parse error); the cause names them instead of saying "no nightly status". */
  readonly unreadable?: readonly { readonly file: string; readonly error: string }[];
}
export interface Diagnosis {
  readonly needsFix: boolean;
  readonly night: string;
  /** Idea slug for tonight's brief: the coordinator files ideas/brainstorm/<slug>.md, then runs pool:check <slug> --claim. */
  readonly slug: string;
  readonly cause: string;
  readonly alreadyMarked: boolean;
  /** nightlySig of the red collected night that caused the verdict ('' for any other cause). */
  readonly sig: string;
  readonly brief: string;
  /** One PC-gate line ('' when no note is known). */
  readonly pcLine: string;
  /** Blockers of a pushed:false status that is not a missed push because nothing is ahead of origin/main ('' otherwise). */
  readonly note: string;
}

const ymd = (d: Date): string => `${String(d.getFullYear())}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Latest 02:00 slot at or before `now`. `localOffsetMin` = OS-minus-Node local shift (default 0), see `shiftLocal`/`osOffsetMin`. */
export const slotOf = (now: Date, localOffsetMin = 0): Date => {
  const d = new Date(shiftLocal(now, localOffsetMin));
  if (d.getHours() < PUSH_SLOT_HOUR) d.setDate(d.getDate() - 1);
  d.setHours(PUSH_SLOT_HOUR, 0, 0, 0);
  return new Date(d.getTime() - localOffsetMin * 60_000);
};
/** The night is keyed by the date of its 02:00 slot. */
export const nightKey = (now: Date, localOffsetMin = 0): string => ymd(shiftLocal(slotOf(now, localOffsetMin), localOffsetMin));
/** A status written 22:00-01:59 belongs to the slot it precedes (00:00-01:59 -> that date's 02:00; 22:00-23:59 -> next date's); from 02:00 on it is the current slot's. */
export function statusNight(t0: Date, localOffsetMin = 0): string {
  const t = shiftLocal(t0, localOffsetMin);
  if (t.getHours() < PUSH_SLOT_HOUR) return ymd(t);
  if (t.getHours() < 22) return nightKey(t0, localOffsetMin);
  const n = new Date(t);
  n.setDate(n.getDate() + 1);
  return ymd(n);
}
/** Unix seconds from `git reflog -1 --date=unix --format=%gd` output (`refs/remotes/origin/main@{1764500000}`) as a Date; undefined when absent. */
export function reflogMovedAt(out: string | undefined): Date | undefined {
  const m = /@\{(\d+)\}/.exec(out ?? '');
  return m?.[1] ? new Date(Number(m[1]) * 1000) : undefined;
}
/** Process exit code for a diagnosis: 0 fine, 21 NOT PUSHED but already launched (or just marked), 20 needs a builder. */
export function exitFor(d: Pick<Diagnosis, 'needsFix' | 'alreadyMarked'>, argv: readonly string[]): number {
  if (!d.needsFix) return 0;
  return d.alreadyMarked || argv.includes('--mark') ? EXIT_MARKED : EXIT_NEEDS_FIX;
}

/** Exit code once unreadable status files are considered: a would-be 0 becomes 22 (state unknown); 20/21 are kept. */
export const exitWithUnreadable = (code: number, unreadable: readonly unknown[]): number => (code === 0 && unreadable.length > 0 ? EXIT_UNAVAILABLE : code);
/** The stderr RED line for one unreadable status file. */
export const unreadableLine = (u: { readonly file: string; readonly error: string }): string => `RED nightly:diagnose: status unreadable ${u.file}: ${u.error.replace(/\s+/g, ' ')}`;

/** Appended to a precheck blocker when claude-env changed after the status was written. */
export const STALE_PRECHECK_NOTE = ' (claude-env changed after this run; stale, re-run pnpm nightly:claude-check)';
/** mtime (ms) of the claude-env file; only the mtime is read, never the contents. Undefined when missing. */
export function claudeEnvMtime(p: string): number | undefined {
  try {
    return statSync(p).mtimeMs;
  } catch {
    return undefined;
  }
}

export function diagnose(i: DiagInput): Diagnosis {
  const off = i.localOffsetMin ?? 0;
  const night = nightKey(i.now, off);
  const slug = `nightly-not-pushed-${night}`;
  const tonight = (s?: StatusLite): StatusLite | undefined => (s && statusNight(new Date(s.finishedAt), off) === night ? s : undefined);
  const fix = tonight(i.fix);
  const push = tonight(i.push);
  // pushedSha means "reached origin/main" only in the fix status; the push status writes it on every run.
  // A later slot overwrites the status file, so origin/main moving at or after tonight's 02:00 slot also proves the night pushed.
  const originMovedTonight = !!i.originMovedAt && i.originMovedAt.getTime() >= slotOf(i.now, off).getTime();
  // ...unless a pushed:false status with blockers finished after that move while main is still ahead: an older green sha was pushed, the tip was not.
  const red = [fix, push].flatMap((s) => (s && !s.pushed ? [s] : []));
  const hasUnpushed = (s: StatusLite): boolean => (s.blockers ?? []).length > 0 || (s.untestedLocal ?? 0) > 0;
  const refusedAfterMove = !i.nothingToPush && !!i.originMovedAt && red.some((s) => hasUnpushed(s) && Date.parse(s.finishedAt) > (i.originMovedAt as Date).getTime());
  const pushedTonight = !!fix?.pushed || !!fix?.pushedSha || !!push?.pushed || (originMovedTonight && !refusedAfterMove);
  const lines: string[] = [];
  let superseded: string | undefined;
  const greenOf = (b: string): string | undefined => (i.gateRows && i.isAncestor ? supersedingGreen(b, i.gateRows, i.isAncestor) : undefined);
  let cause = '';
  let note = '';
  // A collected red e2e night (nightly-status.json) that nothing classified or pushed after it finished is NOT PUSHED, whatever an older push at/after
  // 02:00 says (origin/main moving earlier tonight pushed an older sha) and at any hour (no 05:00 wait).
  const nf = i.nightly ? Date.parse(i.nightly.finishedAt) : Number.NaN;
  const atOrAfter = (iso?: string): boolean => iso !== undefined && Date.parse(iso) >= nf;
  const unclassifiedRed = !!i.nightly && i.nightly.state === 'red' && i.nightly.unrecorded.length > 0 && !Number.isNaN(nf) && !i.lockHeld && !i.nothingToPush
    && !atOrAfter(i.fix?.finishedAt) && !atOrAfter(i.push?.finishedAt) && !(i.originMovedAt && i.originMovedAt.getTime() >= nf);
  const sig = unclassifiedRed && i.nightly ? nightlySig(i.nightly) : '';
  if (unclassifiedRed && i.nightly) {
    cause = `red night: nightly e2e on ${i.nightly.sha.slice(0, 7)} finished ${i.nightly.finishedAt} with ${String(i.nightly.unrecorded.length)} unrecorded failed spec(s) and no fix or push status after it`;
    lines.push(...i.nightly.unrecorded.map((u) => redact(`failing: ${u.file} ${u.title}`)));
  } else if (pushedTonight || i.lockHeld) {
    cause = '';
  } else if (red.length > 0) {
    // A pushed:false status is judged by its own fields: blockers or untested local commits mean unpushed work.
    const unpushed = red.some(hasUnpushed);
    if (unpushed && i.nothingToPush) {
      note = `a nightly status for ${night} has pushed:false but main has 0 commits ahead of origin/main, so nothing was missed: ${red.flatMap((s) => (s.blockers ?? []).map((b) => redact(b))).join(' | ')}`;
    } else if (unpushed) {
      cause = `a nightly status for ${night} has pushed:false with blockers or untested local commits`;
      const all = red.flatMap((s) => s.blockers ?? []);
      // Only when every blocker is a superseded red is nothing left to fix: the night just needs a full e2e run at or after the green.
      if (all.length > 0 && all.every((b) => greenOf(b) !== undefined) && red.every((s) => (s.untestedLocal ?? 0) === 0 && (s.results ?? []).every((r) => r.outcome === 'fixed' || r.outcome === 'flaky'))) {
        superseded = (greenOf(all[0] as string) as string).slice(0, 7);
      }
      for (const s of red) {
        lines.push(...(s.blockers ?? []).map((b) => (b.startsWith('precheck:')
          ? `blocker: ${redact(b)} (recorded ${s.finishedAt}; recheck now with: pnpm nightly:claude-check)${i.claudeEnvMtimeMs !== undefined && i.claudeEnvMtimeMs > new Date(s.finishedAt).getTime() ? STALE_PRECHECK_NOTE : ''}`
          : `blocker: ${redact(b)}${greenOf(b) ? ` (SUPERSEDED by green ${(greenOf(b) as string).slice(0, 7)})` : ''}`)));
        for (const r of (s.results ?? []).filter((x) => x.outcome !== 'fixed' && x.outcome !== 'flaky')) {
          lines.push(redact(`failing: ${r.file ?? '?'} ${r.title ?? ''} (${r.outcome ?? '?'}): ${r.reason ?? ''}`.trimEnd()));
          lines.push(...(r.errorTail ?? []).slice(-3).map((e) => `    ${redact(e)}`));
        }
        lines.push(...(s.gateTail ?? []).map((g) => `gate: ${redact(g)}`));
      }
    }
  } else if (shiftLocal(i.now, off).getHours() >= MISSED_PUSH_CHECK_HOUR && i.mainAhead && i.originMovedAt && i.originMovedAt.getTime() < slotOf(i.now, off).getTime()) {
    const bad = (i.unreadable ?? []).map((u) => `${u.file} (${u.error})`);
    const missing = bad.length > 0 ? `nightly status unreadable for ${night}: ${bad.join(', ')}` : `no nightly status for ${night}`;
    cause = `${missing}; past ${String(MISSED_PUSH_CHECK_HOUR).padStart(2, '0')}:00, origin/main has not moved since before the ${String(PUSH_SLOT_HOUR).padStart(2, '0')}:00 slot while main is ahead`;
  }
  const pcLine = describePcGate(push?.pcGate ?? i.pcGate).map((l) => l.trim()).join('\n');
  const needsFix = cause !== '';
  const alreadyMarked = needsFix && i.marker === night && (sig === '' || i.markerSig === sig);
  const brief = superseded
    ? [
      `Action (no builder): the night of ${night} is NOT PUSHED, but every blocker is a PC gate red already superseded by a green gate; nothing to fix.`,
      ...lines.slice(0, 24).map((l) => `  ${l}`),
      `Run nightly:submit on main at/after ${superseded} (full e2e), then let the push slot go.`,
      ...(pcLine ? [pcLine] : []),
    ].join('\n')
    : needsFix
    ? [
      `Brief (S, builder): the night of ${night} is NOT PUSHED. Cause: ${cause}.`,
      ...lines.slice(0, 24).map((l) => `  ${l}`),
      ...(pcLine ? [pcLine] : []),
      `Log tail: ${i.logPath} (tail -n 80). Also: pnpm nightly:status.`,
      `Idea slug: ${slug} (file ideas/brainstorm/${slug}.md first, then pool:check ${slug} --claim).`,
      'Constraints: never git push or tag; diagnose the cause, fix it in a worktree with a test that fails without the fix; start from the PC-gate line above and the nightly logs; do not re-run gate:commit to reproduce (it runs on the Mac, pc:gate on the PC, and they can disagree).',
    ].join('\n')
    : '';
  return { needsFix, night, slug, cause, alreadyMarked, sig, brief, pcLine, note };
}

function readJson<T>(p: string, bad?: { file: string; error: string }[]): T | undefined {
  try {
    return existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : undefined;
  } catch (e) {
    bad?.push({ file: basename(p), error: e instanceof Error ? e.message : String(e) });
    return undefined;
  }
}
/** Why a parsed status is unusable (not an object, `pushed` not boolean, `finishedAt` not a parseable date), else undefined. Such a file would be silently ignored as "not tonight's". */
export function statusShapeError(v: unknown): string | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return `expected a JSON object, got ${v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v}`;
  const o = v as { pushed?: unknown; finishedAt?: unknown };
  if (typeof o.pushed !== 'boolean') return 'missing or non-boolean "pushed"';
  if (typeof o.finishedAt !== 'string' || Number.isNaN(new Date(o.finishedAt).getTime())) return 'missing or invalid "finishedAt"';
  return undefined;
}
function readStatus(p: string, bad: { file: string; error: string }[]): StatusLite | undefined {
  const v = readJson<unknown>(p, bad);
  if (v === undefined) return undefined;
  const err = statusShapeError(v);
  if (err) {
    bad.push({ file: basename(p), error: err });
    return undefined;
  }
  return v as StatusLite;
}
function lockFacts(p: string): { mtime: number | undefined; pid: number | undefined } {
  try {
    return { mtime: statSync(p).mtimeMs, pid: parseLockPid(readFileSync(p, 'utf8')) };
  } catch {
    return { mtime: undefined, pid: undefined };
  }
}
/** git with every GIT_* variable stripped (a hook or worktree env would point it at the wrong repo); undefined when git fails. */
function gitRun(args: string[]): string | undefined {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
  const r = spawnSync('git', args, { encoding: 'utf8', env });
  return r.status === 0 ? r.stdout.trim() : undefined;
}

/** Stderr line when the missed-push check cannot run (empty reflog of refs/remotes/origin/main, as in a fresh clone, or no origin/main). */
export const SKIP_NOTE = 'nightly:diagnose: WARNING origin/main reflog or origin/main..main unreadable (fresh clone or no origin/main); missed-push check skipped, status-file checks still run';

/** Stderr line when origin/main exists but `git rev-list --count origin/main..main` fails (exit 22). */
export const REVLIST_FAIL_NOTE = 'nightly:diagnose: git failed (rev-list --count origin/main..main) although origin/main exists; missed-push check cannot run, state unknown, not fine';

/** Test-only override: `TTE_LOCAL_OFFSET_MIN` (integer minutes, OS-minus-Node local shift); anything else falls back to `os()`. */
export function offsetFromEnv(env: NodeJS.ProcessEnv, os: () => number): number {
  const raw = env.TTE_LOCAL_OFFSET_MIN;
  return raw !== undefined && /^-?\d+$/.test(raw.trim()) ? Number(raw.trim()) : os();
}

const USAGE = 'tsx tools/ci/nightly-diagnose.ts [--mark]';

/** PC ledger rows (unreadable or missing ledger: none, so nothing is claimed superseded). */
function gateRows(dir: string): PushBlockRow[] {
  try {
    const legacy = readLedger(join(dir, LEDGER_FILE));
    const led = loadLedger(dir);
    return [...(led.ok ? pcRows(legacy, led).rows : legacy)];
  } catch { return []; }
}

export function main(argv: readonly string[], git: (args: string[]) => string | undefined = gitRun): number {
  if (argv.some((a) => a !== '--mark')) {
    process.stderr.write(`nightly:diagnose: unknown argument: ${argv.find((a) => a !== '--mark') as string}\nusage: ${USAGE}\n`);
    return 2;
  }
  const common = git(['rev-parse', '--path-format=absolute', '--git-common-dir']);
  if (!common) {
    process.stderr.write('nightly:diagnose: git failed (rev-parse --git-common-dir); cannot read the status files\n');
    return EXIT_UNAVAILABLE;
  }
  const dir = join(common, 'tte-gate');
  const markerPath = join(dir, 'nightly-diagnose.json');
  const moved = reflogMovedAt(git(['reflog', '-1', '--date=unix', '--format=%gd', 'refs/remotes/origin/main']));
  const count = git(['rev-list', '--count', 'origin/main..main']);
  // Decision (2026-11-30): an empty reflog (fresh clone) or a missing origin/main cannot show whether origin moved, and alerting there would
  // fire on every tick of a clone that never pushes, so the missed-push check is skipped (exit 0) with a loud stderr line; status-file checks still run.
  // Owner rule: a silent check is red. When origin/main resolves but rev-list still fails, state is unknown: exit 22, not a skipped check.
  if (count === undefined && git(['rev-parse', '--verify', '--quiet', 'origin/main']) !== undefined) {
    process.stderr.write(`${REVLIST_FAIL_NOTE}\n`);
    return EXIT_UNAVAILABLE;
  }
  if (moved === undefined || count === undefined) process.stderr.write(`${SKIP_NOTE}\n`);
  const unreadable: { file: string; error: string }[] = [];
  const fix = readStatus(join(dir, 'nightly-fix-status.json'), unreadable);
  const push = readStatus(join(dir, 'nightly-push-status.json'), unreadable);
  const lock = lockFacts(join(dir, 'nightly-fix.lock'));
  const head = git(['rev-parse', 'main']) ?? '';
  const off = offsetFromEnv(process.env, () => osOffsetMin(osLocalMinutes(), new Date()));
  const envMtime = claudeEnvMtime(join(homedir(), '.config', 'tte', 'claude-env'));
  const isAncestor: IsAncestor = (a, b) => git(['merge-base', '--is-ancestor', a, b]) !== undefined;
  const nrawS = readJson<unknown>(join(dir, 'nightly-status.json'));
  const nraw = nrawS as { state?: unknown; sha?: unknown; finishedAt?: unknown; unrecorded?: unknown } | undefined;
  const nightly: NightlyLite | undefined = nraw && typeof nraw.state === 'string' && typeof nraw.sha === 'string' && typeof nraw.finishedAt === 'string' && Array.isArray(nraw.unrecorded)
    ? { state: nraw.state, sha: nraw.sha, finishedAt: nraw.finishedAt, unrecorded: (nraw.unrecorded as { file?: unknown; title?: unknown }[]).map((u) => ({ file: String(u.file ?? '?'), title: String(u.title ?? '') })) }
    : undefined;
  const mk = readJson<{ night?: string; sig?: string }>(markerPath);
  const d = diagnose({
    ...(nightly ? { nightly } : {}),
    ...(mk?.sig !== undefined ? { markerSig: mk.sig } : {}),
    now: new Date(),
    localOffsetMin: off,
    gateRows: gateRows(dir),
    isAncestor,
    pcGate: pcGateNote(dir, head, 'unknown', isAncestor),
    ...(fix ? { fix } : {}),
    ...(push ? { push } : {}),
    ...(moved ? { originMovedAt: moved } : {}),
    ...(unreadable.length > 0 ? { unreadable } : {}),
    mainAhead: Number(count ?? '0') > 0,
    ...(count !== undefined && Number(count) === 0 ? { nothingToPush: true } : {}),
    lockHeld: lockHeld(lock.mtime, Date.now(), lock.pid, undefined, off),
    marker: mk?.night,
    logPath: '~/Library/Logs/dev.tte.nightly-e2e-collect.log',
    ...(envMtime !== undefined ? { claudeEnvMtimeMs: envMtime } : {}),
  });
  for (const u of unreadable) process.stderr.write(`${unreadableLine(u)}\n`);
  const code = exitWithUnreadable(exitFor(d, argv), unreadable);
  if (code === EXIT_UNAVAILABLE) process.stdout.write('nightly:diagnose: UNAVAILABLE, a status file is unreadable (see the RED line on stderr); state unknown, not fine\n');
  else if (code === 0) process.stdout.write(`nightly:diagnose: night is fine (pushed, nothing to push, or not yet due)\n${d.note ? `NOTE: ${d.note}\n` : ''}`);
  else if (argv.includes('--mark')) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(markerPath, `${JSON.stringify({ night: d.night, ...(d.sig ? { sig: d.sig } : {}), markedAt: new Date().toISOString() })}\n`);
    process.stdout.write(`nightly:diagnose: marked ${d.night}\n`);
  } else if (code === EXIT_MARKED) process.stdout.write(`nightly:diagnose: night ${d.night} NOT PUSHED, brief already launched (marker set); check the claim ${d.slug}\n${d.pcLine ? `${d.pcLine}\n` : ''}`);
  else process.stdout.write(`${d.brief}\n\nAfter launching the builder run: pnpm nightly:diagnose --mark\n`);
  return code;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
