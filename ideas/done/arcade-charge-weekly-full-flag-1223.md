---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# Weekly rest run sets the arcade-charge full flag

The arcade-charge spec is rotating per UTC day; `TTE_E2E_ARCADE_CHARGE_FULL=1` runs all its cases. The weekly rest run must set it so each case runs at least weekly. `tierSpecEnv('rest')` in tools/ci/nightly-e2e-flags.ts already scans tests/e2e (specs and support) for every `TTE_E2E_*_FULL`, so the flag is picked up once the rotation merges; add a test that covers support files too.

## Outcome

No list edit was needed: `tierSpecEnv('rest')` (tools/ci/nightly-e2e-flags.ts, idea nightly-e2e-full-flags-auto-1223) derives every `TTE_E2E_*_FULL` flag by scanning tests/e2e, so `TTE_E2E_ARCADE_CHARGE_FULL` joins the weekly rest env as soon as the rotation merges. Added tests/repo/nightly-e2e-full-flags-all.test.ts, which scans specs and support files recursively and fails if any flag read is missing from the rest env. It passes on main too (it guards the derivation, no source change).
