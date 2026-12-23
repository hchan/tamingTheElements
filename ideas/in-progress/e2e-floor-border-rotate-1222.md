---
status: in-progress
added: 2026-12-22
priority: high
---

# arcade-floor-contrast-shots e2e: rotate the border-tuning cases (e2e-floor-border-rotate-1222)

After the floor-contrast rotation the spec still takes about 244 s, mostly the border, veil and gale tests (30-52 s each). Rotate
the four per-element border-tuning cases by the same UTC-day slot. Titles unchanged, skip first in the body, no assertion removed.
Sync tools/ci/e2e-durations.json.
