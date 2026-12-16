/** The `?ff=a,b` flag list of a URL query as a set of trimmed names (empty when `ff` is missing). Import-free; callers keep their own dev/test gate. */
export const ffSet = (search: string): ReadonlySet<string> =>
  new Set((new URLSearchParams(search).get('ff') ?? '').split(',').map((s) => s.trim()));
