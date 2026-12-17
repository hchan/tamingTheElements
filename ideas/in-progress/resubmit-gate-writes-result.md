---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# resubmit-gate.sh writes .scratch/gate-result.json

`queue:ready` reads `.scratch/gate-result.json` {exit, sha} per worktree (gateState in tools/ci/coord-queue-ready.ts) but the tick's gate wrapper only wrote `.scratch/resubmit.log`, so queue:ready printed none. `tools/ci/resubmit-gate.sh` now calls `tools/ci/write-gate-result.ts` (reuses `writeGateResult` from tools/ci/gate-result.ts) after the final attempt, including the rc 75 retry outcome.

## Acceptance

- `tests/repo/resubmit-gate.test.ts`: a failing stub gate leaves `{exit:3, sha:HEAD}`; an rc 75 then 0 retry leaves `{exit:0}`.
- The script exit code is unchanged.
- eslint, typecheck, argv-unknown-flag-ratchet, spawn-timeout-guard, no-tmpdir-in-tests, file-size, tools-ci-headers, repo-map and ideas tests pass.
