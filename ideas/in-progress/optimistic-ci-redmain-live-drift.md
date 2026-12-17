---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# optimistic-ci-redmain-live-drift

## Goal

`docs/OPTIMISTIC-CI.md` Known gaps (~line 172) says `redmain:fix` has only run with `--dry-run`, but `dev.tte.redmain-fix-tick` is installed (`REDMAIN_JOB` in `tools/ci/nightly-install.ts`, daytime window, a no-op without `.claude/red-main.on`). Replace the bullet with the live status.

## Test

New `tests/repo/optimistic-ci-known-gaps.test.ts`: the Known gaps section does not claim dry-run-only while `REDMAIN_JOB` exists, and the job labels named in the doc exist in nightly-install.ts.

## Acceptance

Doc matches the installer; the test fails on the old text.
