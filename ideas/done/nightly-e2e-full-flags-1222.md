---
status: done
priority: high
added: 2026-12-22
---
# Nightly e2e: where the *_FULL flags are set

Rotating e2e specs run one case per UTC day and every case under `TTE_E2E_*_FULL=1`. Decide which run sets them and wire it up.

## Outcome

Choice (a): the weekly rest run sets every `TTE_E2E_*_FULL` flag (`E2E_FULL_FLAGS`, `tierSpecEnv` in `tools/ci/nightly-e2e-flags.ts`, used by `submit` in `tools/ci/nightly-e2e.ts`); the nightly (important tier) sets none. Reason: a weekly rest slot exists (Sunday 10:00) and all the rotating specs (hero-portrait-shot, arcade-floor-contrast-shots, combo-anchor) are in the rest tier, so the nightly stays short and every case still runs weekly. Test: `tests/repo/nightly-e2e-full-flags.test.ts` (scans tests/e2e for `*_FULL` flags). Documented in docs/TESTING.md.
