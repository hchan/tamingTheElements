---
status: idea
added: 2026-12-11
sim: no
size: S
priority: high
---
# Retire fixed known-red records (2026-12)

All 7 records in tools/ci/known-red.json point at ideas already in ideas/done (responsive, roster24-shot ouroth, tour-tile-name-size, pseudo3d-orbit, hero-unselect, keyboard #help trap, picker-bar). Rerun those specs 3 times on the PC through the e2e router and retire every record whose test passed in all 3 runs; keep and document any that failed even once.

Progress 2026-12-11: run 1 of 3 blocked, `e2e ran on: nowhere -> exit 94` (PC down, ssh timeout; no Mac fallback by rule). No records retired; rerun when the PC is up.

Progress 2026-12-12: run 1 of 3 on the PC (job raw-20261212-175147-short-007777): 83 passed, 2 flaky (responsive ultrawide "menu, help, garrison and battle fit the viewport" failed first attempt; one non-record kindrel). Runs 2 and 3 of the first batch reused run 1's job (same tree), so they were not independent; rerunning with distinct trees.

Progress 2026-12-12 (final): three independent PC runs (jobs raw-20261212-175147-short-007777, raw-20261212-182628-short-5ea38b, raw-20261212-191200-short-f797bb): 83/84/84 passed, 0 failed. Retired (clean in all 3): roster24-shot ouroth, tour-tile-name-size, hero-unselect, keyboard #help, picker-bar. Kept: responsive (failed first attempt in run 1), pseudo3d-orbit (failed first attempt in run 2), audio-mute (open, not in scope).

Progress 2026-12-12 (rest slice, known-red-retire-rest-1212): three PC runs on distinct trees (jobs 20261212-220009-short-6eddfc sha 0d23c9f, 20261212-221304-short-5604f8 sha a5c6254, 20261212-225238-short-f3d1d3 sha 4434f42). Retired: pseudo3d-orbit (passed in all 3 runs) and audio-mute (passed in all 3). Kept: responsive (run 1: 1024x768 4:3 "menu, help, garrison and battle fit the viewport" failed first attempt, passed on retry; note updated). One record left open (responsive), so this idea stays in brainstorm.
