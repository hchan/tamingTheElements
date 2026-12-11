---
status: done
sim: no
size: S
added: 2026-12-08
---

# route-summary dur test

Add a `describe('dur')` block to tests/repo/e2e-route-summary.test.ts covering the exported `dur(ms)` in tools/ci/e2e-route-summary.ts (rounding, minute boundary, padding). healthPct is already tested in src/game/hud/round-result.test.ts, so no change there.
