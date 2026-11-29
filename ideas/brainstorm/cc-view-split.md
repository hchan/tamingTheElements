---
status: idea
added: 2026-11-29
---

# Split cc-view.ts (499 lines)

sim: no | size: small | render-only

Move pure helpers from src/game/fx/cc-view.ts into src/game/fx/cc-view-parts.ts (check cc-fx-parts and cc-share names first) and re-export. Add a re-export identity check in cc-view.test.ts; the size budget in tests may be lowered.

Acceptance: move-only, re-exports keep imports, file under 450 lines, existing tests unchanged plus a re-export identity check, gate:fast green. No REPO-MAP edit unless a test requires it.
