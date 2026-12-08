---
status: done
added: 2026-11-30
---

# waitForArena timeout: load and viewsReady half

The `waitForArena` timeout error now ends with `arena: load1=..; viewsReady=false: <half>` (tests/e2e/support/wait.ts, pure `arenaTimeoutDetail`, unit test tests/repo/wait-arena-detail.test.ts). The page cannot expose the HUD-scene half directly (`viewsReady` is one boolean), so the HUD half is inferred: rounds view defined but viewsReady false means the HUD scene is not active. Note: load1 is the runner's (Playwright host) os load, which on a PC-routed run is the PC.

Possible follow-up: expose the two halves separately from `arena-probe.ts` (src change, out of scope here).
