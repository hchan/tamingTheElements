---
status: idea
added: 2026-11-29
---

# Wraith shimmer: owed real-game Echo screenshot

Slice 1 (wraith-shimmer-view) landed `src/game/views/shimmer.ts`, wired in `character-view.ts`, plus the e2e `tests/e2e/status-fx.spec.ts` "a veiled Echo shimmers" which saves `echo-veiled-a`, `echo-veiled-b` and `echo-unveiled` under SHOT_DIR. The only run (`pnpm e2e -- tests/e2e/status-fx.spec.ts -g "veiled Echo"`) was routed as a full lane to the PC and died with exit 93 (job lost, memory pressure), so no screenshot exists. Run that spec when the PC is free, view the three shots (alpha should differ between a and b; unveiled opaque), and record the result here. Also check the reduce-motion path stays at 0.5.

## Finding 2026-11-29

The shimmer code had been silently deleted from main by d68a1e10c (heal-freeze-fx slice A); it was restored by restore-lost-by-d68a1e10c. The screenshot is still owed: run the spec above now that the code is back.

## Verification attempt 2026-11-30 (scout-1130ab)

Router run blocked, not verified: PC unreachable (ssh closed by host), exit 94, no Mac fallback by rule.
`e2e ran on: PC (job ?, short lane) -> exit 94`. No screenshots produced. Rerun when `pnpm pc:probe` is healthy.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: the owed Echo screenshot run of status-fx.spec.ts "a veiled Echo shimmers" when the PC is healthy.
