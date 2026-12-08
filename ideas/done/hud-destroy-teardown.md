---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Hud teardown also on DESTROY

Hud.ts registers teardown only for SHUTDOWN; game.destroy(true) (exit to menu) emits DESTROY without SHUTDOWN, so setChipDrop, flags.arcade and the __TTE__ hooks leak into the next game. Run the teardown once for either event (as Arena.ts does).
