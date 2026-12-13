---
status: done
sim: no
size: small
blocked-by: none
added: 2026-11-29
---
# Nightly fix 07:54Z: "could not prepare the fix worktree" with no reason

Goal: make the status carry the full prep reason; fix the cause if it is in repo code. Files: tools/ci/nightly-fix-prep.ts, tools/ci/nightly-status.ts. Acceptance: a test that fails without the change.

Finding: duplicate of [nightly-fix-worktree-prep](nightly-fix-worktree-prep.md). The newest `.git/tte-gate/nightly-fix-status.json` (sha c4cabb0, finishedAt 2026-11-29T07:54:48Z) holds the bare blocker written by the code before 79ac3b71c/a0434f962. Current main already writes `could not prepare the fix worktree: <step> exit N: <redacted output, last 2000 chars>` into the blocker and the log, `prepReasonLines` prints it in `nightly:status`, `prepOnlyFailure` lets a later run retry that sha, and tests/repo/nightly-fix-prep.test.ts plus nightly-fix-command-b.test.ts pin it. The 07:54Z reason itself was never recorded and cannot be recovered; the log tail shows only later nights. No repo change needed.
