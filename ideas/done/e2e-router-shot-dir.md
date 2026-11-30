---
status: done
added: 2026-11-28
---

# Forward SHOT_DIR (or fetch screenshots) from the PC e2e router

`SHOT_DIR=... pnpm e2e -- tests/e2e/cc-fx.spec.ts` routed to the PC saved no png locally (specs write to SHOT_DIR on the PC; nothing is fetched back), so agents cannot produce the real-game screenshot the visual-work rule asks for. Make the router attach spec screenshots to the results folder or copy them back.

## Shipped (2026-11-28)

With SHOT_DIR set, the router forwards a fixed PC path to the job, fetches it and copies the PNGs into the local SHOT_DIR even on green runs (tools/ci/e2e-route-remote.ts copyShots; tests/repo/e2e-route-shots.test.ts; docs/TESTING.md).
