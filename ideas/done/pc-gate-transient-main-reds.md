---
status: done
added: 2026-11-30
---

# PC unit gate keeps tripping on transient repo-metadata reds that main already fixed

Cause class: main at fault, briefly (real test reds on a mid-sequence commit). All green on main now: I reran the four repo tests on current main (2043 passed) and eslint of `online-ladder.test.ts` is clean.

Evidence (unit lane, gate:commit):
- raw-20261130-061456-unit-118c80: `tests/repo/ideas-links.test.ts` (`ideas/done/e2e-on-the-job-server.md` linked `../brainstorm/e2e-queue-default-flip.md` after that idea moved to in-progress) and `tests/repo/ideas-queue.test.ts` (`brainstorm/pool-check-merged-subject-false-done.md` had a status that did not match its folder).
- raw-20261130-064416-unit-1ae4ee: `tests/repo/touched-specs.test.ts` "e2e-durations.json is rendered in the canonical form (sorted keys, one spec per line)".
- raw-20261130-141238-unit-d01c10: lint only (24 s run): `src/game/app/online-ladder.test.ts:17:39 no-unnecessary-type-assertion`.
- raw-20261130-151535-unit-7be7cc: `tests/repo/owed-reruns.test.ts` "the committed ledger parses and is seeded": expected >= 7 entries, got 6.

Common thread: each came from an ideas, ledger or data file edited by a merge that ran only `gate:fast` or the cheap merge check, so the full repo project saw the red first on the PC. Options: have merge:queue run `vitest --project repo` (about 10 s) when the diff touches `ideas/`, `tools/ci/*.json` or `tests/repo`; derive the owed-reruns seed floor from the ledger instead of a literal 7.
