---
status: done
added: 2026-12-01
sim: no
size: S
---

# Five red repo tests on main (2026-12-01)

Fixed by changing code/docs, not tests:

1. e2e-raw-waits: `tests/e2e/weather-particles.spec.ts` expect.poll got a `message`.
2. ideas-no-done-twin: removed `ideas/brainstorm/repo-tests-embedded-git-noise.md` (done twin exists, shipped by 1605adf04).
3. optimistic-ci-doc-exit-codes: added the exit 23 row to docs/OPTIMISTIC-CI.md.
4. pool-claim-background-doc: `.claude/agents/wp-implementer.md` line 25 names run_in_background.
5. test-file-size: `tests/repo/pool-check.test.ts` (504 lines) split; the sim-inference describe moved to `tests/repo/pool-check-sim-inference.test.ts`.

## Where each red came in (merge on main, first-parent)

1. weather-particles raw poll: ba5cb824d "Weather spawn band follows the pan camera window (weather-particle-art)" (commit 3a2b7b675).
2. brainstorm twin: d5cd857c2 / e93b4ced4 "File evening builder follow-ups (followups-2026-12-01-evening)" (commit 5c5702e3d) re-filed an idea that 1605adf04 (repo-tests-embedded-git-noise) had already moved to done.
3. exit 23 row: ce43b95a1 "pool:check --claim refuses overlapping --files globs with exit 23 (pool-serialise-file-groups)" (commit 6eb864ed4).
4. wp-implementer.md:25 wording: 6a97e2e4e "Merge builder prompt claim before done (builder-prompt-claim-before-done)" (commit bbfe93d09); the doc test is newer than the wording, so the pair was never run together.
5. pool-check.test.ts over 500 lines: ee380b571 (commit 6cf09edef) and ce43b95a1 (6eb864ed4) each added tests; the second one crossed the limit.

## Detection gap

`merge:queue` runs typecheck, depcruise and eslint of changed files only, and builders run only their own tests, so a repo-wide invariant test (size limit, doc/code table sync, ratchets, twin check) that a change breaks in a file it does not touch is seen only by the hourly PC `gate:commit`, which was frozen/late. Candidate fix: run `vitest --project repo` (about 7 s) in `merge:queue` or `gate:fast` for every merge. merge-queue* is frozen in this WP; follow-up for its owner.
