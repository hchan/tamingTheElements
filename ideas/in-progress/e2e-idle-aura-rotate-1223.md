---
status: in-progress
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
