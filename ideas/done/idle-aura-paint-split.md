---
status: done
added: 2026-11-29
---

# Split the idle-aura canvas painters out of idle-aura-view

sim: no | size: small

Move blob, poly, star and paintCell (pure canvas painters, no scene state) from src/game/fx/idle-aura-view.ts (455 lines) into src/game/fx/idle-aura-paint.ts. idle-aura-view imports them. Pure move. Test: src/game/fx/idle-aura-paint.test.ts drives paintCell with a recording fake 2D context: every atlas cell draws, an unknown name draws nothing. It fails without the new module.
