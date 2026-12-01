/**
 * Queue priority for PC jobs (owner 2026-11-30): a retry of an already-red spec or gate runs ahead of routine jobs.
 * The server (tools/gpu-queue/ctl.py `submit-raw --priority high`) places it behind other high jobs and behind any
 * routine job queued 30 min or longer (age cap, no starvation), and never ahead of a job already running.
 */
export type Priority = 'normal' | 'high';

/** Repo-relative spec path of an argument (`tests/e2e/x.spec.ts:87` -> `tests/e2e/x.spec.ts`), or undefined for other args. */
export const specPath = (a: string): string | undefined => /^(.*\.spec\.ts)(?::\d+)?$/.exec(a)?.[1];

/**
 * High when the spec list is non-empty and every spec is a recorded red (known-red e2e entry or owed rerun), or when the
 * caller forces it (`TTE_PC_PRIORITY=high`, the fix loops) or a gate re-runs after a red (`gateWasRed`). `TTE_PC_PRIORITY=normal` wins over all.
 */
export function isFirstRedResubmit(s: { state: string | null; redSince: number | null; firstRedSha: string | null; sha: string | null }): boolean {
  return s.state === 'red' && s.redSince !== null && s.firstRedSha !== null && s.sha === s.firstRedSha;
}

export function priorityFor(o: { args?: readonly string[]; red?: readonly string[]; gateWasRed?: boolean; env?: Record<string, string | undefined> }): Priority {
  const forced = o.env?.['TTE_PC_PRIORITY'];
  if (forced === 'normal') return 'normal';
  if (forced === 'high' || o.gateWasRed) return 'high';
  const specs = (o.args ?? []).map(specPath).filter((s): s is string => s !== undefined);
  const red = new Set((o.red ?? []).map((r) => specPath(r) ?? r));
  return specs.length > 0 && specs.every((s) => red.has(s)) ? 'high' : 'normal';
}
