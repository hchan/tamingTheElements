/**
 * Nightly-push history helpers (split out of nightly-push.ts, T8 A; no behaviour change): readers of the newest-last JSONL
 * run history (nightly-history.jsonl) that pick which sha the push second chance may push (`lastCleanRun`, `lastPushableRun`,
 * `carriedOverRed`, `unrelatedRed`, `tonightNotRun`) and `secondChancePick`, the pick chain of `pushLastGreen`.
 * Git is a structural type (`HistoryGit`), so this module does not import nightly-push.ts back. Tests: tests/repo/nightly-push-history.test.ts.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { redsAreUnrelated } from './nightly-red-unrelated';
import { tierOf, validateStatus, type NightlyStatus } from './nightly-status';

/** Structural subset of PushDeps: just what the git probes need. */
export interface HistoryGit {
  env: Readonly<Record<string, string | undefined>>;
  repo: string;
  run: (cmd: string, args: readonly string[], cwd: string, env: Readonly<Record<string, string | undefined>>, timeoutMs?: number) => { code: number; stdout: string; stderr: string };
}

export type NightVerdict = 'green' | 'known-red' | 'new-red' | 'not-run';

/** What the collected full run says: pass, red with every failure known-red, red with a new failure, or nothing learned. A rest-tier run is not the full run, so it learns nothing (not-run). */
export function nightVerdict(s: NightlyStatus | undefined): NightVerdict {
  if (s && tierOf(s) === 'rest') return 'not-run';
  if (s?.state === 'pass') return 'green';
  if (s?.state === 'red') return s.unrecorded.length === 0 ? 'known-red' : 'new-red';
  return 'not-run';
}

/**
 * The newest recorded full run (history is newest-last JSONL, nightly-history.jsonl) with no new reds (pass, or red with only
 * known-red tests), skipping `exceptSha` (tonight's red run). That sha is the `lastGreenSha` of the push second chance. Corrupt lines are skipped.
 */
export function lastCleanRun(lines: readonly string[], exceptSha: string, accept: (run: NightlyStatus) => boolean = () => true): NightlyStatus | undefined {
  for (let i = lines.length - 1; i >= 0; i--) {
    let v: NightlyStatus | undefined;
    try {
      v = validateStatus(JSON.parse(lines[i] ?? '') as unknown);
    } catch {
      continue;
    }
    if (v && v.sha !== exceptSha && /^[0-9a-f]{40}$/.test(v.sha) && ['green', 'known-red'].includes(nightVerdict(v)) && accept(v)) return v;
  }
  return undefined;
}

/** Newest recorded clean run (excluding `exceptSha`) that can still be pushed: origin/main is its ancestor (plain fast-forward), or it is contained in origin/main (tip fallback). Side-branch runs are skipped. */
export function lastPushableRun(d: HistoryGit, lines: readonly string[], exceptSha: string): NightlyStatus | undefined {
  const anc = (a: string, b: string): boolean => d.run('git', ['merge-base', '--is-ancestor', a, b], d.repo, d.env).code === 0;
  return lastCleanRun(lines, exceptSha, (r) => anc('origin/main', r.sha) || anc(r.sha, 'origin/main'));
}

/** Tonight's red run when every unrecorded red was already failing in the previous run (another sha): nothing new broke since. Compared by file and title. */
export function carriedOverRed(lines: readonly string[], tonightSha: string): NightlyStatus | undefined {
  const all: NightlyStatus[] = [];
  for (const l of lines) {
    try {
      const v = validateStatus(JSON.parse(l) as unknown);
      if (v) all.push(v);
    } catch {
      /* skip corrupt line */
    }
  }
  const ti = all.map((s) => s.sha === tonightSha && s.state === 'red').lastIndexOf(true);
  const tonight = all[ti];
  if (!tonight || !/^[0-9a-f]{40}$/.test(tonight.sha)) return undefined;
  const prev = all.slice(0, ti).reverse().find((s) => s.sha !== tonightSha && (s.state === 'red' || s.state === 'pass'));
  if (!prev) return undefined;
  const key = (t: { file: string; title: string }): string => `${t.file}\u0000${t.title}`;
  const had = new Set(prev.failed.map(key));
  return tonight.unrecorded.every((t) => had.has(key(t))) ? tonight : undefined;
}

/**
 * True when `sha` is, or contains, a commit whose full run had new reds and no clean full run was recorded after it. A gate:commit green has
 * no browser evidence, so such a sha is never a push target (2026-12-27: 9561c99 went out 58 min after its own red run). A proven fix goes
 * through the re-verify path (push-slot-reverify.ts) or a clean full run.
 */
export function containsNewRed(lines: readonly string[], sha: string, anc: (a: string, b: string) => boolean): boolean {
  for (let i = lines.length - 1; i >= 0; i--) {
    let v: NightlyStatus | undefined;
    try {
      v = validateStatus(JSON.parse(lines[i] ?? '') as unknown);
    } catch {
      continue;
    }
    const verdict = nightVerdict(v);
    if (verdict === 'green' || verdict === 'known-red') return false;
    if (v && verdict === 'new-red' && (v.sha === sha || anc(v.sha, sha))) return true;
  }
  return false;
}
/** Import specifiers (`from '..'`, `import('..')`, `import '..'`) of a repo file; undefined when unreadable. One level only. */
export function readImportsFrom(repo: string): (file: string) => string[] | undefined {
  return (file) => {
    try {
      const src = readFileSync(join(repo, file), 'utf8');
      return [...src.matchAll(/(?:from\s+|import\s*\(\s*|import\s+)['"]([^'"]+)['"]/g)].map((m) => m[1] ?? '');
    } catch {
      return undefined;
    }
  };
}

/** Tonight's newest red run, when every unrecorded red spec is unrelated to the files changed since `baseSha` (`redsAreUnrelated`; unknown is related). */
export function unrelatedRed(d: HistoryGit, lines: readonly string[], tonightSha: string, baseSha: string): NightlyStatus | undefined {
  let tonight: NightlyStatus | undefined;
  for (const l of lines) {
    try {
      const v = validateStatus(JSON.parse(l) as unknown);
      if (v && v.sha === tonightSha && v.state === 'red') tonight = v;
    } catch {
      /* skip corrupt line */
    }
  }
  if (!tonight || !/^[0-9a-f]{40}$/.test(tonight.sha) || tonight.unrecorded.length === 0) return undefined;
  const diff = d.run('git', ['diff', '--name-only', `${baseSha}..${tonight.sha}`], d.repo, d.env);
  if (diff.code !== 0) return undefined;
  const changed = diff.stdout.split('\n').map((f) => f.trim()).filter(Boolean);
  const specs = [...new Set(tonight.unrecorded.map((t) => t.file))];
  return redsAreUnrelated(changed, specs, readImportsFrom(d.repo)) ? tonight : undefined;
}

/** True when tonight's newest recorded run at `sha` is not-run or pending (no results). */
export function tonightNotRun(lines: readonly string[], sha: string): boolean {
  let state: string | undefined;
  for (const l of lines) {
    try {
      const v = validateStatus(JSON.parse(l) as unknown);
      if (v && v.sha === sha) state = v.state;
    } catch {
      /* skip corrupt line */
    }
  }
  return state === 'not-run' || state === 'pending';
}

/** A last green full run older than this is a stale target: it predates fixes on main and its gate:commit cannot be trusted (2026-12-10/11: c83d951, 99 h old, failed lint twice). */
export const STALE_TARGET_MAX_AGE_MS = 48 * 3_600_000;

export interface SecondChanceOpts {
  /** Clock for the staleness check; without it no run is treated as stale. */
  readonly now?: Date;
  /** PC-gate `lastGreenSha`: a fresher target when the last green full run is stale. */
  readonly pcGreen?: string | null;
}

export type SecondChanceKind = 'not-run' | 'unrelated' | 'last-green' | 'carried' | 'stale' | 'none';
export interface SecondChancePick {
  readonly kind: SecondChanceKind;
  /** The sha to push (tonight's for not-run, unrelated, carried; the last green run's for last-green; the skipped run's for stale; '' for none). */
  readonly sha: string;
  /** The chosen run (undefined for not-run and none). */
  readonly run?: NightlyStatus;
  /** Set when the newest green run was skipped for a newer-descending one (the "push rule" line). */
  readonly rule?: string;
  /** For 'stale': the run is already contained in origin/main (true) or diverged from it (false). */
  readonly staleBehind?: boolean;
  /** For 'stale': the green run is too old (STALE_TARGET_MAX_AGE_MS) and no fresher PC-green sha could replace it. */
  readonly staleTarget?: boolean;
}

/**
 * The pick chain of the push second chance (`pushLastGreen`), without pushing: tonight did not run, tonight's reds are unrelated to
 * the diff since the last green run, the last green run that origin/main can fast-forward to, tonight's carried-over reds, a stale
 * green run (needs a fresh run), or nothing. Runs git probes (a fetch, merge-base, diff) only through `git`.
 */
export function secondChancePick(lines: readonly string[], tonightSha: string, git: HistoryGit, opts: SecondChanceOpts = {}): SecondChancePick {
  if (tonightNotRun(lines, tonightSha)) {
    // Tonight has no results, but an older green run has e2e evidence: when origin/main is its ancestor the push is a plain fast-forward.
    // Only 'last-green' qualifies (unrelated/carried need tonight's results); anything else stays not-run.
    const pick = pickFromRuns(lines, tonightSha, git, opts);
    const moves = pick.kind === 'last-green' && git.run('git', ['merge-base', '--is-ancestor', pick.sha, 'origin/main'], git.repo, git.env).code !== 0;
    return moves ? pick : { kind: 'not-run', sha: tonightSha };
  }
  return pickFromRuns(lines, tonightSha, git, opts);
}

function pickFromRuns(lines: readonly string[], tonightSha: string, git: HistoryGit, opts0: SecondChanceOpts): SecondChancePick {
  const isAnc = (a: string, b: string): boolean => git.run('git', ['merge-base', '--is-ancestor', a, b], git.repo, git.env).code === 0;
  const opts: SecondChanceOpts = opts0.pcGreen && containsNewRed(lines, opts0.pcGreen, isAnc) ? { ...opts0, pcGreen: null } : opts0;
  const newest = lastCleanRun(lines, tonightSha);
  // Prefer the newest clean run that origin/main can fast-forward to: a green sha on a side branch (forked before origin/main) is skipped.
  let last = lastPushableRun(git, lines, tonightSha) ?? newest;
  const rule = last && newest && last.sha !== newest.sha ? `push rule: newest green ${newest.sha.slice(0, 7)} is not a descendant of origin/main; using ${last.sha.slice(0, 7)} (newest green that descends it)\n` : undefined;
  const ruleOnly = rule === undefined ? {} : { rule };
  let stale: NightlyStatus | undefined;
  let staleBehind = false;
  // Tonight's reds share nothing with the diff since the last green run: tonight's own sha is pushed (tested; reds unrelated).
  const unrelated = last ? unrelatedRed(git, lines, tonightSha, last.sha) : undefined;
  if (unrelated) return { kind: 'unrelated', sha: unrelated.sha, run: unrelated, ...ruleOnly };
  if (last) {
    git.run('git', ['fetch', 'origin', 'main'], git.repo, git.env);
    // A last green run that origin/main does not descend from can never fast-forward: skip it and say a fresh run is needed.
    // A run already contained in origin/main (staleBehind) is not a target either: pushing it moves nothing, and pushCleanNight would then
    // report that old sha as tonight's tested commit (2026-12-02: 396f450 named while tonight's red run was 2d88847). Both cases end as 'stale'.
    if (git.run('git', ['merge-base', '--is-ancestor', 'origin/main', last.sha], git.repo, git.env).code !== 0) {
      staleBehind = git.run('git', ['merge-base', '--is-ancestor', last.sha, 'origin/main'], git.repo, git.env).code === 0;
      stale = last;
      last = undefined;
    }
  }
  if (last && opts.now && opts.pcGreen) {
    // A PC green sha that descends the last green run and origin/main, is on main and is within the age cap beats the last green run at any age
    // (2026-12-11: c83d951, 20 h old, was reused although it failed gate:commit lint). Unknown commit age keeps the old rule.
    const pc = opts.pcGreen;
    const anc = (a: string, b: string): boolean => git.run('git', ['merge-base', '--is-ancestor', a, b], git.repo, git.env).code === 0;
    if (/^[0-9a-f]{40}$/.test(pc) && pc !== last.sha && anc('origin/main', pc) && anc(last.sha, pc) && anc(pc, 'main')) {
      const committed = Number(git.run('git', ['show', '-s', '--format=%ct', pc], git.repo, git.env).stdout.trim());
      if (Number.isFinite(committed) && committed > 0 && opts.now.getTime() - committed * 1000 <= STALE_TARGET_MAX_AGE_MS) {
        const fresher = { ...last, sha: pc, reason: `${last.reason}; target ${last.sha.slice(0, 7)} replaced by PC green ${pc.slice(0, 7)}` };
        return { kind: 'last-green', sha: pc, run: fresher, rule: `push rule: PC green ${pc.slice(0, 7)} descends the last green run ${last.sha.slice(0, 7)}; using the PC green\n` };
      }
    }
  }
  if (last && opts.now && opts.now.getTime() - Date.parse(last.finishedAt) > STALE_TARGET_MAX_AGE_MS) {
    // Stale target: prefer a fresher PC-green sha that origin/main can fast-forward to and main contains; else refuse, never repeat the old sha.
    const pc = opts.pcGreen;
    const anc = (a: string, b: string): boolean => git.run('git', ['merge-base', '--is-ancestor', a, b], git.repo, git.env).code === 0;
    if (pc && /^[0-9a-f]{40}$/.test(pc) && pc !== last.sha && anc('origin/main', pc) && anc(last.sha, pc) && anc(pc, 'main')) {
      const fresher = { ...last, sha: pc, reason: `${last.reason}; stale target ${last.sha.slice(0, 7)} replaced by PC green ${pc.slice(0, 7)}` };
      return { kind: 'last-green', sha: pc, run: fresher, rule: `push rule: stale target ${last.sha.slice(0, 7)} is older than ${String(STALE_TARGET_MAX_AGE_MS / 3_600_000)} h; using PC green ${pc.slice(0, 7)}\n` };
    }
    return { kind: 'stale', sha: last.sha, run: last, staleBehind: false, staleTarget: true, ...ruleOnly };
  }
  if (last) return { kind: 'last-green', sha: last.sha, run: last, ...ruleOnly };
  const carried = carriedOverRed(lines, tonightSha);
  if (carried) return { kind: 'carried', sha: carried.sha, run: carried, ...ruleOnly };
  if (stale && staleBehind && opts.pcGreen) {
    // The last green full run is already inside origin/main (nothing to push) and tonight has no usable run: the newest PC gate:commit green is
    // the superseding target when it fast-forwards origin/main and main contains it (2026-12-12 dry run: c83d951 contained, PC 7f7457d 93 ahead).
    const pc = opts.pcGreen;
    const anc = (a: string, b: string): boolean => git.run('git', ['merge-base', '--is-ancestor', a, b], git.repo, git.env).code === 0;
    if (/^[0-9a-f]{40}$/.test(pc) && pc !== stale.sha && anc('origin/main', pc) && anc(pc, 'main') && !anc(pc, 'origin/main')) {
      const fresher = { ...stale, sha: pc, reason: `${stale.reason}; stale target ${stale.sha.slice(0, 7)} (already in origin/main) superseded by PC green ${pc.slice(0, 7)}` };
      return { kind: 'last-green', sha: pc, run: fresher, rule: `push rule: last green ${stale.sha.slice(0, 7)} is already in origin/main; using PC gate:commit green ${pc.slice(0, 7)}\n` };
    }
  }
  if (stale) return { kind: 'stale', sha: stale.sha, run: stale, staleBehind, ...ruleOnly };
  return { kind: 'none', sha: '', ...ruleOnly };
}
