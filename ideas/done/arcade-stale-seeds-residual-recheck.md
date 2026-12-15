---
status: done
added: 2026-12-15
priority: medium
---

# Arcade stale-seed residuals: visible, and rechecked

The three RESIDUAL seeds in tests/repo/arcade-stale-seeds.test.ts were skipped silently (`it.skipIf`). Recheck on 2026-12-15: all three (hyalia vs glimmaw 2864583637, hyalia vs abyssor 2864583637, hyalia vs umbrel 3986495513) now resolve, so the residual list is empty and they run as normal cases. A future stalling seed goes in RESIDUAL and runs as `it.fails` (shown as expected-fail, red when it starts passing). A guard test checks every RESIDUAL key is a pinned case.
