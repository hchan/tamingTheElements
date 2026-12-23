/** Spec switches that make a rotating e2e spec run every case (idea nightly-e2e-full-flags-1222). Only the weekly rest run sets them, so the nightly stays short. Add a new TTE_E2E_<NAME>_FULL here; tests/repo/nightly-e2e-full-flags.test.ts scans tests/e2e and fails when one is missing. */
export const E2E_FULL_FLAGS: readonly string[] = ['TTE_E2E_PORTRAIT_FULL', 'TTE_E2E_FLOOR_FULL', 'TTE_E2E_COMBO_FULL', 'TTE_E2E_FACING_FULL'];

/** Env the nightly submit adds to the router call: all *_FULL flags for the rest tier (weekly), none for important or full. The router forwards them to the PC job (e2e-route-env.ts). */
export function tierSpecEnv(tier: string): Record<string, string> {
  return tier === 'rest' ? Object.fromEntries(E2E_FULL_FLAGS.map((f) => [f, '1'])) : {};
}
