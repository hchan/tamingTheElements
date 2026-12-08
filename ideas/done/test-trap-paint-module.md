---
status: done
added: 2026-12-02
sim: no
size: S
---
# Unit test for src/game/fx/trap-paint.ts

Problem: `src/game/fx/trap-paint.ts` (per-kind trap painters, rune ring arming, `paintTrap` dispatch) has no unit test.

Proposed fix: pure tests with a recording fake for Phaser Graphics: dispatch by kind, lit rune segments by `phase.arm`, armed pulse glow, alpha scaling, per-kind accents.

Test: `src/game/fx/trap-paint.test.ts`.
