---
status: done
priority: high
added: 2026-12-20
class: bug
added: 2026-12-20
---
# e2e router judges the proof sha against HEAD at submit time

`pnpm e2e -- <spec>` exited 99 (`[MISMATCH ... NOT PROOF for HEAD]`) when HEAD moved during the run, because the tested sha was compared with HEAD at the end of the run.

## Outcome

`runRouted` now captures HEAD before the run (`RunInfo.submitHead`); `warnHead`, `snapshotHead`, the MISMATCH tag and the result file compare against it. The end-of-run HEAD is still read and named in the WARN when it moved (`headWarnAtSubmit` in tools/ci/e2e-run-sha.ts). A run of neither the submit-time HEAD nor its same-tree snapshot is still 99. The `e2e ran on:` format is unchanged. Test: tests/repo/e2e-router-sha-at-submit.test.ts.
