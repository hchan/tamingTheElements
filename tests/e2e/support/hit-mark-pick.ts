// Which element cases the hit-mark spec runs in full motion. Cost: each case boots the arena and takes shots (~30 s), so by default ONE
// element runs per UTC day (rotating, every element covered every cases.length days). TTE_E2E_HIT_MARK_FULL=1 runs all of them.
// The single reduced-motion case is not rotated (the spec runs it every time).
const DAY_MS = 86_400_000;

export function pickHitMarkCases<T>(cases: readonly T[], env: Readonly<Record<string, string | undefined>>, nowMs: number): readonly T[] {
  if (env['TTE_E2E_HIT_MARK_FULL'] === '1' || cases.length === 0) return cases;
  const slot = Math.floor(nowMs / DAY_MS) % cases.length;
  const one = cases[slot];
  return one === undefined ? cases : [one];
}
