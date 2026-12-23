---
status: done
added: 2026-12-22
priority: high
---

# arcade-floor-contrast-shots e2e: rotate the border-tuning cases (e2e-floor-border-rotate-1222)

After the floor-contrast rotation the spec still takes about 244 s, mostly the border, veil and gale tests (30-52 s each). Rotate
the four per-element border-tuning cases by the same UTC-day slot. Titles unchanged, skip first in the body, no assertion removed.
Sync tools/ci/e2e-durations.json.

## Outcome

tests/e2e/arcade-floor-contrast-shots.spec.ts: the four border-tuning cases skip (first line of the body, titles unchanged) unless
their index is the UTC-day slot (same SLOT/FULL as the floor cases; TTE_E2E_FLOOR_FULL=1 or SHOT_DIR runs all). No assertion removed.
Kept daily: the veil test (border: true on air keeps the tuning hook exercised), the gale test (only coverage of the GALE_WARN outline
shot), the one floor case, and arcade-stage-floors.spec.ts covers the stage swap for all four elements every night.

Before: 244 s (durations json, one floor case + 4 border + veil + gale). After (PC, default mode): 142 s wall (job 142 s, 4 passed,
3 skipped). Full mode not proven on the PC (router drops TTE_E2E_* env).
PC e2e 20261223-061807-short-b365a7 499fa3a short x1: 4 passed, 0 failed, 3 skipped, 2m18s (queue 0s)
