---
status: done
added: 2026-11-29
---

# Nightly c4cabb0: the 7 reds the status list dropped

sim: no | size: small | blocked-by: none

`nightly:status` listed 2 of 9 failures for c4cabb0. The raw artifact (`tte-gate/nightly-results.json`) has all 9: `responsive.spec.ts` x8 (one per viewport describe) and `weather-d5-help.spec.ts` x1. The stored status was written by an older parser that dropped the describe path and collapsed same-title reds; the current parser lists all 9 (fixture test in tests/repo/nightly-status.test.ts). The old list showed one collapsed `responsive.spec.ts` entry for the 8 viewport reds, so 7 were hidden. The 8 are (title `menu, help, garrison and battle fit the viewport`, each under its describe): viewport 800x600, 1024x768 4:3, 1280x720, 1366x768, 1920x1080, 2560x1440, 2560x1440 dsf2, 3440x1440 ultrawide.

Rerun: `pnpm e2e -- tests/e2e/responsive.spec.ts` (all 8 viewports), `pnpm e2e -- tests/e2e/weather-d5-help.spec.ts`.
