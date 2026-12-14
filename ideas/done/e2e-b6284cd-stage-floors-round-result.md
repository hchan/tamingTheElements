---
status: done
added: 2026-12-14
priority: high
---

# arcade-stage-floors and round-result deep-equality reds (full run b6284cd)

Full run on b6284cd (job raw-20261214-060829-full-7f501a), 8 reds, 0 known-red. Two are `toEqual` assertion failures: arcade-stage-floors.spec.ts:14 (water stage tile floor, patches, trap pads) and round-result.spec.ts:54 (YOU WIN with the score and what happened).

goal: read each failure detail (nightly:status brief, rerun once through the PC router), say spec drift, product regression or flake, and fix or record it. Likely drift from SIM_VERSION 162-165 (Ash Maw, Brine Leech) or a stage/trap data change.
files: tests/e2e/arcade-stage-floors.spec.ts, tests/e2e/round-result.spec.ts; src only if a real regression is found
test: pnpm e2e -- those two specs via the PC router, before and after
acceptance: both green on merged main, or recorded in tools/ci/known-red.json with cause and owner
sim: no

## Findings (2026-12-14)

Rerun on the PC short lane at HEAD 881a972: arcade-stage-floors (4 stages) and round-result (2 tests), 6 passed, 0 failed. No src or spec change between b6284cd and main touches either spec or the stage/trap data. Failure detail of the full run was not available locally, so the verdict is flake (not reproduced once), not proven. No fix made; nothing recorded in known-red.json. If the red recurs, capture the toEqual diff from the full-run report first.
