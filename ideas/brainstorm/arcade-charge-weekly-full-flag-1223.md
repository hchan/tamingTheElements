---
status: idea
added: 2026-12-23
priority: medium
size: S
sim: no
class: chore
---
# Weekly rest run sets the arcade-charge full flag

The arcade-charge spec is rotating per UTC day; `TTE_E2E_ARCADE_CHARGE_FULL=1` runs all its cases. The weekly rest run must set it so each case runs at least weekly. `tierSpecEnv('rest')` in tools/ci/nightly-e2e-flags.ts already scans tests/e2e (specs and support) for every `TTE_E2E_*_FULL`, so the flag is picked up once the rotation merges; add a test that covers support files too.
