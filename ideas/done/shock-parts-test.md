---
status: done
added: 2026-11-29
sim: no
size: S
---

# shock-parts.ts unit test

`src/game/fx/shock-parts.ts` (pooled numbers, pops, rings, wash and split steppers) is imported by no test (`git grep shock-parts` finds only shock-view and shock-numbers). Add `src/game/fx/shock-parts.test.ts` with fake Text, Graphics, Scene and filters. Test only; no production change.

Done: shipped, merge 5690df2bb (shock-parts-test).
