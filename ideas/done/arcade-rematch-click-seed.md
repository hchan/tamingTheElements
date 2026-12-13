---
status: done
added: 2026-12-13
priority: medium
---

# Rematch click leaked the MouseEvent as the match seed

`src/game/app/arcade-versus.ts` passed `startBattle(seed?: number)` straight to the results view as the rematch handler, so the browser
called `startBattle(MouseEvent)`. `seed ?? ...` kept the event, `arcadeSetup` coerced it to seed 0, so every rematch replayed seed 0
(same stage, partners, personality) and the host hook (join-in prompt) never ran because `seed === undefined` was false.

Fix: the rematch handler is `() => { startBattle(); }`. Test: the existing rematch dom test now asserts the launched seed is a number
(it was an object on main).
