// Shared strict integer flag parsing for the tools/sim probes (range-probe, round-pacing, stun-lock).

/** Strict integer flag: digits only, within [min, max]. Throws a message naming the flag. */
export function parseIntFlag(flag: string, raw: string | undefined, def: number, min: number, max: number): number {
  if (raw === undefined) return def;
  const n = /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
  if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(`--${flag}: expected an integer in ${String(min)}..${String(max)}, got "${raw}"`);
  return n;
}
