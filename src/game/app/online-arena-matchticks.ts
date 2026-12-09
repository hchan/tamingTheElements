/** Strict `?matchticks=N` parse: 1 to 9 plain decimal digits and a value above 0, else `undefined` (the default: no early draw). Rejects `1e3`, `0x10`, ` 5`, `+5` and `5.0`. */
export function parseMatchTicks(raw: string | null): number | undefined {
  if (raw === null || !/^\d{1,9}$/.test(raw)) return undefined;
  const n = Number(raw);
  return n > 0 ? n : undefined;
}
