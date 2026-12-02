/**
 * Culprit search for a red main (always-5 S18). Order: flake guard (probe the red sha twice), cheap blame (merges whose
 * changed files hit the failing files), then a binary search over the first-parent chain in a dedicated worktree.
 * Every git call and every probe goes through injected deps so tests use a temp repo and a fake probe. The worktree
 * is always removed. A probe is the cheap check of ONLY the failing files (never the full gate); e2e probes go via the
 * router to the PC, never the Mac (that is the caller's probe, not this file).
 */
export type RunResult = { code: number; stdout: string };
export type Run = (args: string[], cwd: string) => RunResult;
export type ProbeResult = 'pass' | 'fail' | 'skip';
/** Probe the tree currently checked out in `worktree`. */
export type Probe = (sha: string, worktree: string) => ProbeResult;

export type BisectInput = {
  repo: string;
  /** Worktree path, e.g. `<repo>/.claude/worktrees/redmain-bisect`. Must not exist. */
  worktree: string;
  lastGreen: string;
  red: string;
  failingFiles: readonly string[];
  run: Run;
  probe: Probe;
};

export type BisectResult =
  | { kind: 'flaky'; reason: string }
  | { kind: 'inconclusive'; reason: string }
  | { kind: 'culprit'; culprit: string; confidence: 'blame' | 'bisect'; interacting: boolean; singleMerge: boolean; subject: string; paths: string[] };

const norm = (f: string): string => f.replace(/\\/g, '/').replace(/^\.\//, '');

/** Pure: first-parent commits (oldest first) whose changed files include a failing file; the failing file may be given by basename. */
export function blameCandidates(changed: ReadonlyMap<string, readonly string[]>, failing: readonly string[]): string[] {
  const want = failing.map(norm);
  const out: string[] = [];
  for (const [sha, files] of changed) {
    if (files.some((f) => want.some((w) => norm(f) === w || norm(f).endsWith(`/${w}`)))) out.push(sha);
  }
  return out;
}

/** Pure: binary search for the first failing index in an oldest-first list whose last element is known failing. -1 when a probe is skipped. */
export function firstFailing(shas: readonly string[], probe: (sha: string) => ProbeResult): number {
  let lo = 0;
  let hi = shas.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const r = probe(shas[mid]!);
    if (r === 'skip') return -1;
    if (r === 'fail') hi = mid;
    else lo = mid + 1;
  }
  return shas.length === 0 ? -1 : lo;
}

export function bisectRedMain(i: BisectInput): BisectResult {
  const git = (args: string[], cwd: string = i.repo): RunResult => i.run(args, cwd);
  const lines = (r: RunResult): string[] => r.stdout.split('\n').map((l) => l.trim()).filter(Boolean);
  const chain = lines(git(['rev-list', '--first-parent', '--reverse', `${i.lastGreen}..${i.red}`]));
  if (chain.length === 0) return { kind: 'inconclusive', reason: 'empty first-parent range' };
  const added = git(['worktree', 'add', '--detach', i.worktree, i.red]);
  if (added.code !== 0) return { kind: 'inconclusive', reason: 'worktree add failed' };
  try {
    const at = (sha: string): boolean => git(['checkout', '--detach', '--force', sha], i.worktree).code === 0;
    const probeAt = (sha: string): ProbeResult => (at(sha) ? i.probe(sha, i.worktree) : 'skip');
    for (let n = 0; n < 2; n++) {
      const r = probeAt(i.red);
      if (r === 'pass') return { kind: 'flaky', reason: `red sha passed on probe ${n + 1}` };
      if (r === 'skip') return { kind: 'inconclusive', reason: 'probe skipped on the red sha' };
    }
    const changed = new Map<string, string[]>();
    for (const sha of chain) changed.set(sha, git(['diff', '-z', '--name-only', `${sha}^1`, sha]).stdout.split('\0').filter(Boolean));
    const blamed = blameCandidates(changed, i.failingFiles);
    let culprit: string;
    let confidence: 'blame' | 'bisect';
    if (blamed.length === 1) {
      culprit = blamed[0]!;
      confidence = 'blame';
    } else {
      const idx = firstFailing(chain, probeAt);
      if (idx < 0) return { kind: 'inconclusive', reason: 'bisect probe skipped' };
      culprit = chain[idx]!;
      confidence = 'bisect';
    }
    const parents = lines(git(['rev-list', '--parents', '-n', '1', culprit]))[0]?.split(' ').length ?? 1;
    const singleMerge = parents === 3;
    const subject = lines(git(['log', '-1', '--format=%s', culprit]))[0] ?? '';
    // Interacting: the culprit alone, replayed on last-green, is green.
    let interacting = false;
    if (singleMerge) {
      if (!at(i.lastGreen)) return { kind: 'inconclusive', reason: 'checkout of last-green failed' };
      const pick = git(['cherry-pick', '--no-commit', '-m', '1', culprit], i.worktree);
      interacting = pick.code !== 0 ? true : i.probe(culprit, i.worktree) === 'pass';
      git(['reset', '--hard', '--quiet'], i.worktree);
    }
    return { kind: 'culprit', culprit, confidence, interacting, singleMerge, subject, paths: changed.get(culprit) ?? [] };
  } finally {
    git(['worktree', 'remove', '--force', i.worktree]);
    git(['worktree', 'prune']);
  }
}
