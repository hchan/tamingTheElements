/**
 * Push source when gate:commit is red on the tested (newest full-e2e green) sha and main has moved on (2026-12-10/11: c83d951, 393 commits
 * behind, lint reds main had fixed). The replacement is the newest sha the PC gate passed with gate:commit (pc-gate-status `lastGreenSha`):
 * it must descend the tested sha, fast-forward origin/main, be contained in main and not already be in origin/main. No laptop gate runs
 * (gate:fast exits 3 under .claude/no-laptop-gates.on); the PC verdict is the evidence. Pure: git ancestry is injected.
 */
export interface GateGreenInput {
  readonly tested: string;
  /** PC-gate `lastGreenSha`, or null/undefined. */
  readonly pcGreen?: string | null;
  /** `git merge-base --is-ancestor a b` as a boolean. */
  readonly anc: (a: string, b: string) => boolean;
  /** The PC green is, or contains, a commit with new browser reds (`containsNewRed`): never a push target. */
  readonly newRed?: (sha: string) => boolean;
}
export interface GateGreenPick { readonly sha: string; readonly rule: string }

/** The PC-gate-green sha to push in place of a gate:commit-red tested sha, or undefined (then nothing is pushed). */
export function pickGateGreen(i: GateGreenInput): GateGreenPick | undefined {
  const g = i.pcGreen;
  if (!g || !/^[0-9a-f]{40}$/.test(g) || g === i.tested) return undefined;
  if (!i.anc(i.tested, g) || !i.anc('origin/main', g) || !i.anc(g, 'main') || i.anc(g, 'origin/main')) return undefined;
  if (i.newRed?.(g)) return undefined;
  return { sha: g, rule: `PC gate:commit green ${g.slice(0, 7)} descends the tested sha ${i.tested.slice(0, 7)}` };
}
