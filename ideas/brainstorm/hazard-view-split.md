---
status: idea
added: 2026-11-29
---

# Split hazard-view.ts (500 lines)

sim: no | size: small | render-only

Move constants and pure helpers (about lines 14-210: hazardWarnAlpha, chevronShift, edgeCues, dustLook, earthPulse, columnMarks) from src/game/fx/hazard-view.ts into src/game/fx/hazard-look.ts and re-export. Add an identity check in hazard-view.test.ts.

Acceptance: move-only, re-exports keep imports, file under 450 lines, existing tests unchanged plus a re-export identity check, gate:fast green. No REPO-MAP edit unless a test requires it.
