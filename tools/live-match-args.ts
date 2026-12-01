// Pure env parsing for tools/live-match.ts (no side effects, so tests can import it).
export const DEFAULT_BATCHES = 20;
/** TTE_BATCHES: unset gives 20; otherwise digits only and a positive safe integer. undefined means a usage error. */
export function parseBatches(raw: string | undefined): number | undefined {
  if (raw === undefined) return DEFAULT_BATCHES;
  if (!/^[0-9]+$/.test(raw)) return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}
