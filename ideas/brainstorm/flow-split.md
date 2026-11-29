---
status: idea
added: 2026-11-29
---

# Split flow.ts (494 lines)

sim: no | size: small | render-only

Move screen helpers from src/game/app/flow.ts into a new file beside flow-kit.ts and re-export. flow.test.ts unchanged; run the dom flow tests.

Acceptance: move-only, re-exports keep imports, file under 450 lines, existing tests unchanged plus a re-export identity check, gate:fast green. No REPO-MAP edit unless a test requires it.
