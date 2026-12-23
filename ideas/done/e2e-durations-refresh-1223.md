---
status: done
added: 2026-12-23
priority: high
size: S
sim: no
class: e2e-trim
---
# Refresh e2e-durations.json from the newest full run

goal: `tools/ci/e2e-durations.json` predates about 20 trims; re-record it from the newest nightly results with `e2e:durations -- --from ... --write` and file trim ideas for the specs that are now the most expensive.
files: tools/ci/e2e-durations.json, ideas/brainstorm/
test: tests/repo/ideas-queue.test.ts and the e2e-durations repo tests
acceptance: the file's source and sha name the newest run; srcTests stay in sync; up to 5 trim ideas filed.

## Outcome

Re-recorded from the newest nightly results (job raw-20261223-141947-full-68fff0, sha 1692962, 2026-12-23, PC): 59 specs of the important tier refreshed with `e2e:durations -- --from --write` (rows of specs the run did not execute are unchanged, so 163 shot/rest-tier rows still hold the 2026-12-21 numbers). `--sync-src` changed nothing further. Fresh top: online-result 186 s, arcade-local 77, arcade 68, tutorial 52, arcade-defence 49, tester-mode 48, arcade-charge 45, arcade-rounds 40, a11y-features 38, arcade-tag 37. Five trim ideas filed (arcade-local, arcade-rounds, a11y-features, tour, a11y; suffix 1223b). Ranking in .scratch/top15.md.
