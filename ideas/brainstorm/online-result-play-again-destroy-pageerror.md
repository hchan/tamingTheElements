---
title: online-result Play again page error "Cannot read properties of undefined (reading 'destroy')" (1 of 20)
status: idea
priority: medium
added: 2026-12-16
---

Found by the 20-repeat stress of tests/e2e/online-result.spec.ts (see online-result-flake-stress-run): "Play again starts a second agreed match" (line 192) failed once in 20 on the PC: the afterEach page-error check got `Cannot read properties of undefined (reading 'destroy')`. No stack was kept (tests/e2e/parity/helpers.ts collectErrors pushes only `e.message`).

Next: (1) make collectErrors also record `e.stack` (check specs that assert on exact messages first), (2) rerun the 192 test with `--repeat 40` on the PC to get a stack, (3) fix the teardown race (candidates: src/game/app/online-quick.ts dropMatch/destroyGame while the second arena boots) with a failing-first test.
