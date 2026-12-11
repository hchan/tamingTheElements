---
status: done
priority: medium
added: 2026-12-09
---
# Nightly spec count 380 vs 386

Goal: explain why the 2026-12-09 full nightly e2e (02b33d5) ran 380 tests while the previous run (d5c4fba) ran 386.

## Finding (expected, no bug)

Nothing was dropped or skipped. Evidence: `nightly-results.json` stats are 374 expected + 6 unexpected = 380, 0 skipped; the run passed 87 explicit spec files.
`playwright test --list` of those same 87 files gives 386 at d5c4fba (previous run) and 380 at 02b33d5 (tonight). The whole suite lists 731 / 714 tests
in 182 files; the nightly selection is the 87-file list, so the suite total is not the comparison.

Arithmetic, d5c4fba to 02b33d5: minus 9, plus 3 = minus 6.
- Removed 9 (commit 87c0b4196, pyramid-stage-hazards-and-sprite-sheets-down, moved to Node): 8 `sprite-sheets.spec.ts` "is drawn from its rigged atlas" tests (curomo, cyclonius, echo, ishimi, lavax, rokcore, sindarosa, wispera) and `stage-hazards.spec.ts` "reduced motion > the hazard warning firms up steadily".
- Added 3: `arcade-floor-contrast-shots` "gale telegraph border shot", `arena-hint-contrast-shots` "bottom hints are readable" on the earth and fire stages.

The "specs may be missing" warning is a false alarm after an intentional demotion of e2e tests; no code change.
