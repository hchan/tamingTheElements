/**
 * Placement policy for the builder check burst (vitest related + tsc + eslint): PC first, Mac fallback, as the
 * `check:builder` row of offload-routes.json says. Pure: callers pass facts, never a host, IP, user or key.
 * Rules shared with the e2e router: a red result is final (never rerun on the other machine); an unreachable PC
 * (exit 94) or busy lane (95) before any test ran falls back to the Mac under cpu-slot.
 */
export type Placement = 'pc' | 'mac' | 'none';

export interface RouteFacts {
  /** `git config tte.remote` is set (the value itself is never read here). */
  remoteConfigured: boolean;
  /** The job server answered a capability probe. */
  pcReachable: boolean;
  /** The changed files are committed, so the PC can fetch them by sha (a dirty tree stays on the Mac). */
  treeCommitted: boolean;
  /** Operator override: `--mac` or TTE_BUILDER_PLACEMENT=mac. */
  forceMac?: boolean;
  /** `--pc-only`: never place on the Mac; a PC that cannot run it yields placement 'none' (caller exits 94). */
  pcOnly?: boolean;
  /** The diff touches a risk row (risk-paths.ts). Builders send only risk rows to the PC (4060 load plan T1); a non-risk row stays on the Mac. */
  risky?: boolean;
}

export interface Decision {
  placement: Placement;
  reason: string;
}

export function decidePlacement(f: RouteFacts): Decision {
  if (f.risky === false) return { placement: 'mac', reason: 'not a risk row: the Mac runs it under cpu-slot' };
  const d = decideDefault(f);
  if (f.pcOnly && d.placement === 'mac') return { placement: 'none', reason: `${d.reason}; --pc-only never uses the Mac` };
  return d;
}

function decideDefault(f: RouteFacts): Decision {
  if (f.forceMac) return { placement: 'mac', reason: 'forced to the Mac' };
  if (!f.remoteConfigured) return { placement: 'mac', reason: 'no PC remote configured' };
  if (!f.treeCommitted) return { placement: 'mac', reason: 'uncommitted changes cannot be fetched by the PC' };
  if (!f.pcReachable) return { placement: 'mac', reason: 'PC unreachable' };
  return { placement: 'pc', reason: 'PC first' };
}

/** Exit codes meaning the PC ran nothing (unreachable, busy): only these may fall back to the Mac. */
export const NOT_RUN_CODES: readonly number[] = [94, 95];

/** After a PC attempt: fall back to the Mac only when the PC never ran the checks; a real red is final. */
export function fallbackAfterPc(exitCode: number, pcOnly = false): Placement | null {
  if (exitCode === 0 || pcOnly) return null;
  return NOT_RUN_CODES.includes(exitCode) ? 'mac' : null;
}
