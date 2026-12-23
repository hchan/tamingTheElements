---
status: in-progress
added: 2026-12-22
priority: high
---

# arcade-floor-contrast-shots e2e: one element per day (e2e-floor-contrast-rotate-1222)

tests/e2e/arcade-floor-contrast-shots.spec.ts takes about 326 s, 4 of its tests being per-element boots (fire, water, air, earth;
the earth case also holds the trap-telegraph shots). Run one element case per day by default with the rotating-slot scheme of
hero-portrait-shot.spec.ts (UTC day modulo slots). TTE_E2E_FLOOR_FULL=1 or SHOT_DIR runs all four. No assertion is removed; the
skipped cases are only deferred to their day. Sync tools/ci/e2e-durations.json.
