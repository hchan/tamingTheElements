/** Clamp `t` to 0..1. A leaf module (no imports) so pose-math and tag-entry can both use it without a cycle. */
export function clamp01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t;
}
