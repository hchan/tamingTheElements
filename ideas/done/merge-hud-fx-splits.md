---
status: done
added: 2026-11-27
---

# Merge backlog: HUD and fx function splits (6 + 2 branches)

Finished one-commit refactor branches (no behaviour change), not yet on main. Queued in a merge chain unless noted. None touch src/core or goldens; none are duplicates. Shared-file hits: none of the named shared files (hud-combo, hud-status-chips, round-view etc. are siblings, not Hud.ts/action-bar.ts); action-bar-view.ts is the view next to action-bar.ts, check for conflicts there.

| Branch | Commit | What | Queued | Shared/core | Dup |
|---|---|---|---|---|---|
| wt-long-hud3 | b1f6949e | round-result-view: mountSlab, rosterOf | queued | no | no |
| wt-long-hud4 | e692915f | tag-view: drawFlashes, placeCallOverHead | queued | no | no |
| wt-long-hud5 | b88ed60d | round-view: buildParts, drawHalo, drawBand, readCards, drawCards | queued | no | no |
| wt-long-hud6 | 0aae032c | fx/defence-pops: placeOne, PlaceState | queued | no | no |
| wt-long-hud16 | 1453d2a2 | hud-combo placeComboText split | queued | no | no |
| wt-long-hud17 | 93db2318 | hud-status-chips drawStatusChips helpers | queued | no | no |
| wt-long-misc11 | bc8bd862 | fx/signature-view: draw helpers to module level | queued | no | no |
| wt-long-scenes14 | a60dee68 | action-bar-view update draw helpers | queued | near action-bar.ts (view file) | no |

## Next step
All 8: merge via merge:queue (top-down, gate:fast after each).

Progress (2026-11-28): not yet merged, still ahead of main: wt-long-hud16(1) wt-long-hud17(1) wt-long-hud3(1) wt-long-hud4(1) wt-long-hud5(1) wt-long-hud6(1) wt-long-misc11(1) wt-long-scenes14(1).

Progress (2026-11-29): merged to local branch: wt-long-hud3 (round-result-view, dropped from longFunctionFiles), wt-long-hud6 (defence-pops; still has createPopBoard at 128 lines, so it stays in longFunctionFiles), wt-long-misc11 (signature-view, dropped from longFunctionFiles). Skipped as low value: wt-long-hud17. Still open: wt-long-hud4, hud5, hud16, scenes14.

Closed 2026-11-30: obsolete, work already on main (tools/ci/size-grandfather.json longFunctionFiles is empty, MAX_LONG_FUNCTION_FILES = 0, eslint max-lines-per-function 120 enforced on src/game and src/ui; renderSmooth measured 90 lines; old wt-long-* branches thousands of commits behind main)
