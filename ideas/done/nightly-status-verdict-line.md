---
status: done
size: S
added: 2026-11-30
---
# nightly:status prints a verdict line first

`pnpm nightly:status` today dumps test-run output. Put one line on top: last green full-run sha, whether it is newer than origin/main (ancestor check), commits main is ahead, and the push blocker in words (for example "last green 396f450 is older than origin/main; need a green full run on a newer commit").

Files: the nightly status tool under tools/ci (find with git grep), plus a unit test of the pure verdict function that fails without it. No sim.
Source: 2026-11-30 diagnosis of the NOT PUSHED night, which took several commands to read.

Done: verdictLine in tools/ci/nightly-status.ts, printed first by `pnpm nightly:status` (nightly-e2e.ts); test in tests/repo/nightly-status.test.ts.
