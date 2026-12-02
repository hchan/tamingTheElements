/** Local calendar date (YYYY-MM-DD) of an instant; idea files stamp the owner's day, never UTC (`toISOString().slice(0, 10)` is UTC). */
export function localDate(d: Date = new Date()): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${String(d.getFullYear())}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
