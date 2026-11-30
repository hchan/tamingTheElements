/** Pure grid step for the hero picker cursor. Horizontal moves clamp to [0, n-1]; vertical moves off the grid keep `cur`. */
export function nextCursor(cur: number, n: number, columns: number, dx: number, dy: number): number {
  const next = cur + dx + dy * columns;
  if (dx !== 0) return Math.max(0, Math.min(n - 1, next));
  return next < 0 || next >= n ? cur : next;
}
