---
status: done
added: 2026-12-01
sim: no
---

# e2e exitHint: PC job exit codes

Tonight's `nightly:status` printed "exit: 93 = unrecognised" for a lost PC job. `exitHint` in `tools/ci/e2e-failure-detail.ts` knows only 1/124/126/127/130/137/139/143.

Map the job.sh and router codes (92, 93, 95, 96, 97, 98, 99; from the `tools/ci/pc-job.ts` header and `tools/ci/e2e-result.ts`) and label the died block's RAM line "Mac free RAM" (it is the Mac's, not the PC's).

Files: `tools/ci/e2e-failure-detail.ts`, `tests/repo/e2e-failure-detail.test.ts`.
Test: `exitHint(93)` is not "unrecognised" and names job-lost; `diedBeforeReport` prints "Mac free RAM".
