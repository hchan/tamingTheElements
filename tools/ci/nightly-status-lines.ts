// Pure label, verdict and brief helpers split out of nightly-status.ts (no fs, git or clock; callers inject them).
// Structural parameter types keep this module free of imports from nightly-status.ts.
/** Clock skew tolerated between the PC that writes a status and the Mac that reads it: up to this far in the future still reads as just written. */
export const FUTURE_SKEW_TOLERANCE_MS = 120_000;

/** `N h old` for an ISO time; `age unknown` when unparseable, `age unknown (timestamp in the future)` beyond FUTURE_SKEW_TOLERANCE_MS of skew (never reads as fresh); within it, `0 h old`. */
export function ageOf(iso: string, nowMs: number): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return 'age unknown';
  if (t - nowMs > FUTURE_SKEW_TOLERANCE_MS) return 'age unknown (timestamp in the future)';
  return `${String(Math.round(Math.max(0, nowMs - t) / 3600_000))} h old`;
}

/** Age of a status: from finishedAt (startedAt while unfinished). */
export function ageText(s: { readonly finishedAt: string; readonly startedAt: string }, nowMs: number): string {
  return ageOf(s.finishedAt || s.startedAt, nowMs);
}

/** One line telling a stale red from a live one; undefined when the sha is main HEAD (ahead 0). `ahead` undefined = unknown. */
export function staleRedNote(sha: string, finishedAt: string, ahead: number | undefined, nowMs: number): string | undefined {
  if (ahead === 0) return undefined;
  const short = sha.slice(0, 7);
  const age = ageOf(finishedAt, nowMs);
  const n = ahead === undefined ? '?' : String(ahead);
  return `  ${short} is ${age}, main is ${n} commit${ahead === 1 ? '' : 's'} ahead; ${short} is not main HEAD: rerun the failing files before treating this as live`;
}

/** ` (+N other errors: a; b)` for collapsed repeats whose errors differ; each clipped to 120 chars. */
export function otherErrorsNote(t: { readonly otherErrors?: readonly string[] }): string {
  const o = t.otherErrors ?? [];
  return o.length ? ` (+${String(o.length)} other error${o.length > 1 ? 's' : ''}: ${o.map((e) => e.slice(0, 120)).join('; ')})` : '';
}

/** Unique vitest test files named by the failing entries of a red precheck (tsc and e2e entries are skipped). */
export function precheckTestFiles(failing: readonly string[] | undefined): string[] {
  const out = new Set<string>();
  for (const f of failing ?? []) {
    const m = /^(\S+\.test\.ts)\b/.exec(f.trim());
    if (m?.[1]) out.add(m[1]);
  }
  return [...out];
}

/** Both shas and, after `rerun` (the named files on main; true = pass), a STALE or RED marker. undefined when no rerun applies. */
export function precheckRerunLine(preSha: string, mainSha: string, files: readonly string[], rerun: (files: readonly string[]) => boolean): string | undefined {
  if (preSha === mainSha || files.length === 0) return undefined;
  const ok = rerun(files);
  const head = `  precheck ${preSha.slice(0, 7)} vs main ${mainSha.slice(0, 7)}: rerun of ${String(files.length)} file${files.length === 1 ? '' : 's'} on main`;
  return ok ? `${head} PASSED: precheck is STALE (no longer applies)` : `${head} FAILED: precheck is still RED`;
}

/** Short sha of the newest commit that touched a spec file since the nightly sha, or undefined. */
export type TouchedSince = (file: string) => string | undefined;

/** Builds a TouchedSince from an injected git runner (args after `git`, returns stdout). A git failure means "unknown", never an error. */
export function makeTouchedSince(git: (args: readonly string[]) => string, nightlySha: string): TouchedSince {
  return (file) => {
    // Playwright reports the file relative to testDir.
    const path = file.startsWith('tests/') ? file : `tests/e2e/${file}`;
    try {
      const sha = git(['log', '-1', '--format=%H', `${nightlySha}..main`, '--', path]).trim();
      return /^[0-9a-f]{7,40}$/.test(sha) ? sha.slice(0, 7) : undefined;
    } catch {
      return undefined;
    }
  };
}

/** A merged ideas/done file: slug, its text, and the commit that last touched it (short sha, committer date ISO). */
export interface DoneIdea { readonly slug: string; readonly text: string; readonly sha: string; readonly mergedAt: string }
export interface FixedRef { readonly slug: string; readonly sha: string }
/** Looks up the done idea that fixed a red; undefined when none. */
export type FixedBy = (t: { readonly file: string; readonly title: string; readonly line?: number }) => FixedRef | undefined;

/** Pure: the newest done idea merged after the run (`runAt`, ISO) that cites the red's spec file and either `file:line` or the exact title. */
export function findDoneIdea(t: { readonly file: string; readonly title: string; readonly line?: number }, ideas: readonly DoneIdea[], runAt: string, bySha = false): FixedRef | undefined {
  const runMs = Date.parse(runAt);
  const base = t.file.slice(t.file.lastIndexOf('/') + 1);
  const hits = ideas.filter((i) => {
    const at = Date.parse(i.mergedAt);
    if (!bySha && (!Number.isFinite(at) || !Number.isFinite(runMs) || at <= runMs)) return false; // bySha: ideas are already the run's sha..main range
    return i.text.includes(base) && ((t.line !== undefined && i.text.includes(`${base}:${String(t.line)}`)) || (t.title.length > 0 && i.text.includes(t.title)));
  });
  hits.sort((a, b) => Date.parse(b.mergedAt) - Date.parse(a.mergedAt));
  return hits[0] ? { slug: hits[0].slug, sha: hits[0].sha } : undefined;
}

export const makeFixedBy = (ideas: readonly DoneIdea[], runAt: string, bySha = false): FixedBy => (t) => findDoneIdea(t, ideas, runAt, bySha);

/** `fixed on main by ideas/done/<slug>.md (commit <sha>), awaiting a green run`. */
export const fixedText = (f: FixedRef): string => `fixed on main by ideas/done/${f.slug}.md (commit ${f.sha}), awaiting a green run`;

/** One ready S-brief line for an unrecorded red: spec, title, exact rerun, and the commit that touched the spec since the nightly (when known). */
export function briefLine(t: { readonly file: string; readonly title: string; readonly line?: number; readonly error?: string; readonly otherErrors?: readonly string[] }, since?: string): string {
  const path = t.file.startsWith('tests/') ? t.file : `tests/e2e/${t.file}`;
  return `spec ${path}${t.line ? `:${String(t.line)}` : ''} | title "${t.title}"${t.error ? ` | first error: ${t.error}` : ''}${otherErrorsNote(t)} | rerun \`pnpm e2e -- ${path}\`${since ? ` | commit since nightly: ${since}` : ''}`;
}

export const PREP_REASON_PREFIX = 'could not prepare the fix worktree: ';

/** The fix-prep failure reason (nightly-fix-prep.ts stores `could not prepare the fix worktree: <why>` as a blocker) on its own labelled line; empty when none. */
export function prepReasonLines(blockers: readonly string[]): string[] {
  const b = blockers.find((x) => x.startsWith(PREP_REASON_PREFIX));
  return b ? [`fix worktree prep failed: ${b.slice(PREP_REASON_PREFIX.length)}`] : [];
}

export interface VerdictInput {
  /** Newest full run with no new reds (green or known-red only); undefined when none is recorded. */
  readonly greenSha?: string;
  /** `git merge-base --is-ancestor origin/main <greenSha>`: the green run is newer than origin/main (a plain fast-forward). */
  readonly originIsAncestor?: boolean;
  /** `git merge-base --is-ancestor <greenSha> origin/main`: the green run is already contained in origin/main. */
  readonly greenInOrigin?: boolean;
  /** `git rev-list --count origin/main..main`; undefined when unknown. */
  readonly ahead?: number;
  /** Committer date (ISO 8601) of the origin/main tip (`git log -1 --format=%cI origin/main`): the best local proxy for when origin/main last moved; no network. */
  readonly originCommitIso?: string;
  /** Clock for the age, epoch ms. */
  readonly nowMs?: number;
}

/** "origin/main last moved 2026-11-28 (4 days ago)"; hours under a day; undefined when the date is missing or unparsable. */
export function originAgeText(iso: string | undefined, nowMs: number | undefined): string | undefined {
  if (!iso || nowMs === undefined) return undefined;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return undefined;
  const hours = Math.max(0, Math.floor((nowMs - t) / 3_600_000));
  const days = Math.floor(hours / 24);
  const age = days >= 1 ? `${days} day${days === 1 ? '' : 's'} ago` : `${hours} hour${hours === 1 ? '' : 's'} ago`;
  return `origin/main last moved ${iso.slice(0, 10)} (${age})`;
}

/** The one line `pnpm nightly:status` prints first: last green full run, newer than origin/main or not, commits ahead, and the push blocker in words. */
export function verdictLine(i: VerdictInput): string {
  const age = originAgeText(i.originCommitIso, i.nowMs);
  const line = verdictBody(i);
  return age ? `${line}; ${age}` : line;
}

function verdictBody(i: VerdictInput): string {
  const ahead = i.ahead === undefined ? 'unknown number of' : String(i.ahead);
  if (!i.greenSha) return `verdict: no green full run recorded; main is ${ahead} commits ahead of origin/main; blocker: need a green full run before anything can be pushed`;
  const g = i.greenSha.slice(0, 7);
  const head = `verdict: last green full run ${g}`;
  if (i.originIsAncestor && !i.greenInOrigin) return `${head} is newer than origin/main; main is ${ahead} commits ahead; blocker: none, the push of ${g} can fast-forward origin/main`;
  if (i.greenInOrigin) return `${head} is not newer than origin/main (already contained in it); main is ${ahead} commits ahead; blocker: last green ${g} is older than origin/main; need a green full run on a newer commit`;
  return `${head} is not newer than origin/main (diverged); main is ${ahead} commits ahead; blocker: origin/main is not an ancestor of ${g}; need a green full run on a commit that contains origin/main`;
}
