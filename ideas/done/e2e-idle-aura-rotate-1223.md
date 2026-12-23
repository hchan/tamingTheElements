---
status: done
added: 2026-12-23
size: S
priority: high
sim: no
class: e2e-trim
---

# Rotate tests/e2e/idle-aura.spec.ts by race (e2e-idle-aura-rotate-1223)

Goal: the default run checks ONE of the 4 races (UTC-day slot, as hero-portrait-shot.spec.ts); TTE_E2E_IDLE_AURA_FULL=1 or SHOT_DIR
runs all 4. Edit only that spec (plus e2e-durations.json sync). Test: the spec through the router before (239 s) and after.
Acceptance: green, faster, no assertion removed.

## Outcome (2026-12-23)

Before 239 s (PC e2e 20261223-092954-short-62481e, 4 passed). After 65 s (PC e2e 20261223-094306-short-41bc2e, 1 passed, 1m05s):
73% faster by default. The default run checks one race by UTC day (`Math.floor(Date.now() / 86_400_000) % 4`, pin with
TTE_E2E_IDLE_AURA_SLOT); TTE_E2E_IDLE_AURA_FULL=1 or SHOT_DIR runs all four. No assertion removed. Caveat: the router does not forward
caller env to the PC (e2e-route-env-passthrough-1222 is done; unverified for this flag), so a FULL run there may need a pinned slot or SHOT_DIR.
