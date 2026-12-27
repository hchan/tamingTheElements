/** Mac load1 at or above this pauses new launches (coordinator-loop rule 3); check:builder refuses to start a submission too. */
export const BUILDER_LOAD_CAP = 28;
/** Exit code of check:builder when it refuses because the Mac is overloaded; nothing was run or submitted. */
export const EXIT_LOAD_REFUSED = 77;

/** Pure: a one-line refusal when load1 is at or above the cap, else undefined. */
export function loadRefusal(load1: number, cap: number = BUILDER_LOAD_CAP): string | undefined {
  if (!(load1 >= cap)) return undefined;
  return `check:builder: Mac load1 ${load1.toFixed(1)} is at or above ${String(cap)}; nothing submitted, retry when load drops (exit ${String(EXIT_LOAD_REFUSED)})`;
}

/** Host load1; `TTE_POOL_LOAD1` (a number) overrides it, as for pool pacing. */
export function currentLoad1(env: NodeJS.ProcessEnv, host: () => number): number {
  const raw = env['TTE_POOL_LOAD1'];
  const n = raw !== undefined && raw !== '' ? Number(raw) : NaN;
  return Number.isFinite(n) ? n : host();
}
