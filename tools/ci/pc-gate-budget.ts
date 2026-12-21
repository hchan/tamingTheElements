/** Soft time budget for one `pc:gate tick`: checked between steps, so a slow PC call defers the next step instead of blowing the caller's foreground timeout (2026-12-21: tick over 120 s lost the rest of the coordinator tick). Pure; no IO, no clock reads. */

/** Default budget (ms): well under a 120 s foreground limit; the 240 s watchdog in pc-gate.ts stays as the hard cap. */
export const TICK_BUDGET_MS = 60_000;

/** Lenient parse of TTE_PC_GATE_TICK_BUDGET_MS: plain decimal digits and positive, else the default. */
export function tickBudgetMs(env: Readonly<Record<string, string | undefined>>): number {
  const raw = env.TTE_PC_GATE_TICK_BUDGET_MS;
  if (raw === undefined || !/^\d+$/.test(raw)) return TICK_BUDGET_MS;
  const n = Number(raw);
  return n > 0 && n <= 2_147_483_647 ? n : TICK_BUDGET_MS;
}

/** True when the budget is spent (elapsed at or past it). */
export const budgetSpent = (startMs: number, nowMs: number, budgetMs: number): boolean => nowMs - startMs >= budgetMs;

/** The one line a deferred step prints; names the step so nothing is dropped silently. */
export const budgetLine = (step: string): string => `pc:gate tick: budget exceeded at ${step}, deferred`;
