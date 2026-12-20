---
status: done
added: 2026-12-17
priority: medium
sim: no
---
# resubmit-gate retries rc=94 and rc=75 once by itself

Goal: when the gate wrapper (`resubmit-gate.sh`, in repo once the gate-result branch lands) ends rc=94 (PC unreachable) or rc=75 (cpu-slot wait timed out), it waits through `tools/ci/wait-until.sh` (bounded, never a bare loop) for `pc:probe` to say up or busy, then resubmits once and logs `retry 1` in `resubmit.log`. Why: on 2026-12-17 five gates ended rc=94/75 and each needed a manual resubmit on a later tick, about 10 min of lost queue time each. Test: tests/repo case with a stubbed router returning 94 then 0 (one retry, final rc=0) and 94 twice (gives up, rc=94). Files: tools/ci/resubmit-gate.sh, its test. Blocked-by: resubmit gate-result branch (gate-result.json) merging.

Outcome: done 2026-12-19, resubmit-gate.sh retries rc 94/75 once via resubmit-gate-decide.ts (landed with the verdict branch; the retry branch was already contained); tests/repo/resubmit-gate-retry.test.ts.
