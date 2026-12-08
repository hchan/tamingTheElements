// Strict integer CLI arg parsing for tools/sim scripts (digits only, bounded).
export interface IntArgOpts { min: number; max?: number; fallback?: number; fail?: (msg: string) => never }

export function parseIntArg(raw: string | undefined, name: string, opts: IntArgOpts): number {
  const max = opts.max ?? Number.MAX_SAFE_INTEGER;
  if (raw === undefined) {
    if (opts.fallback !== undefined) return opts.fallback;
    raw = '';
  }
  const n = /^\d{1,15}$/.test(raw) ? Number(raw) : NaN;
  if (Number.isInteger(n) && n >= opts.min && n <= max) return n;
  const msg = `${name}: expected an integer in [${opts.min},${opts.max ?? 'inf'}], got ${raw}`;
  if (opts.fail) return opts.fail(msg);
  console.error(msg);
  process.exit(2);
}
