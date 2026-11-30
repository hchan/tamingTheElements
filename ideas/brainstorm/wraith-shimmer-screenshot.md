<<<<<<< HEAD
---
status: idea
added: 2026-11-29
---

# Wraith shimmer real-game screenshot

Goal: owed real-game screenshot of the Echo wraith shimmer (src/game views shimmer + character-view). The earlier shot was lost to PC exit 93.

## Finding 2026-11-29 (blocked, no screenshot taken)

The shimmer code is not on main. Commit 4afc4ad54 added src/game/views/shimmer.ts, shimmer.test.ts, the character-view.ts hook and a status-fx.spec.ts step (merged via fdb6acc6d). Commit d68a1e10c (heal-freeze-fx slice A, 43 files, 378+/519-) silently deleted shimmer.ts, shimmer.test.ts and the status-fx.spec.ts addition, and this idea file's earlier copy. `git grep -i shimmer -- src tests/e2e` on main finds only ambient overlays. No e2e run was attempted (nothing to capture).

Next: restore shimmer.ts, its test, the character-view.ts hook and the status-fx.spec.ts step from 4afc4ad54 (check the other 39 files of d68a1e10c for further collateral deletions), then take the screenshot via `pnpm e2e -- tests/e2e/status-fx.spec.ts`.
||||||| 073a6e998
=======
---
status: idea
added: 2026-11-29
---

# Wraith shimmer: owed real-game Echo screenshot

Slice 1 (wraith-shimmer-view) landed `src/game/views/shimmer.ts`, wired in `character-view.ts`, plus the e2e `tests/e2e/status-fx.spec.ts` "a veiled Echo shimmers" which saves `echo-veiled-a`, `echo-veiled-b` and `echo-unveiled` under SHOT_DIR. The only run (`pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"`) was routed as a full lane to the PC and died with exit 93 (job lost, memory pressure), so no screenshot exists. Run that spec when the PC is free, view the three shots (alpha should differ between a and b; unveiled opaque), and record the result here. Also check the reduce-motion path stays at 0.5.
>>>>>>> restore-lost-by-d68a1e10c
