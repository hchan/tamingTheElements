---
status: idea
added: 2026-11-29
---

# Split idle-aura.ts (486 lines)

sim: no | size: small | render-only

Move the remaining pure look helpers from src/game/fx/idle-aura.ts (schedule already split in b2eedef83) into a new idle-aura-look.ts and re-export.

Acceptance: move-only, re-exports keep imports, file under 450 lines, existing tests unchanged plus a re-export identity check, gate:fast green. No REPO-MAP edit unless a test requires it.
