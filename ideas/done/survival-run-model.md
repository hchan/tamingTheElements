---
status: done
priority: low
added: 2026-12-14
sim: no
size: S
---

# survival-run-model

Goal: A pure Survival model. Nothing is wired, so the player cannot see it yet.

Files: src/game/app/survival-run.ts (new), src/game/app/survival-run.test.ts (new)

Test: The foe sequence is the same for a fixed seed; there are no repeats or mirrors over 50 rounds; the level boundaries hold; life clamps for 0 hp, full hp, and when maxHp is 0; share line text, including "1 win".

Acceptance: gate:fast green; nothing wired. Wiring is a follow-up beyond these 6: a "Survival" button on Versus plus a best-streak store, placed after slice 6.
