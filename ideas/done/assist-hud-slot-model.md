---
status: done
priority: medium
added: 2026-12-15
sim: no
size: S
---

# assist-hud-slot-model

Goal: Pure action-bar model: shows "Assist" with variant name, whole seconds while cooling, "on" while on screen; hidden with no partner or while ASSIST_ENABLED is false. Imports only @core/index.

Files: src/game/hud/assist-slot.ts, src/game/hud/assist-slot.test.ts

Test: unit table over the states

Acceptance: gate:fast and tests/repo green
