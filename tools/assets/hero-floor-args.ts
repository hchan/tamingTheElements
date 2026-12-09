// Strict parsing of the --min flag of hero-floor-contrast.ts (side-effect free so tests can import it).
export const DEFAULT_MIN = '1.5';

/** Plain decimal only (no '', hex, exponent, Infinity, sign); otherwise throws a usage error. */
export function parseMin(raw: string | undefined): number {
  const s = raw ?? DEFAULT_MIN;
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`usage: --min must be a plain decimal number >= 0 (got "${s}")`);
  const n = Number(s);
  if (!Number.isFinite(n)) throw new Error(`usage: --min must be a finite number (got "${s}")`);
  return n;
}
