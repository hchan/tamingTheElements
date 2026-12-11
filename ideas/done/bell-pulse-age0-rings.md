---
status: done
added: 2026-12-08
sim: no
size: S
---

# Bell pulse age-0 test cannot fail

`src/game/fx/hyalia-zephra-abyssor-fx.test.ts` asserts `rings.length >= 0` for `bellPulse(0,0,0,false)`, which is always true. At age 0 t=0, so rings is empty but the pulse still has 10 motes. Replace with real assertions; also pin that reduced=true at age 0 has 3 rings (t=0.5). Test only.
