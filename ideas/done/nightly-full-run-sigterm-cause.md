---
status: done
added: 2026-12-02
---

# Name what killed the full nightly e2e (rc 143)

## Problem

The full e2e on the PC ended "job end rc=143 after 7757s MemAvailable=21967MB" at test 200 of ~615 and was recorded as exit 93. Findings:
the "free RAM: 425 MB" in the died block is the Mac's (freeResources of the local repo), not the PC's (PC had 21967 MB). Not the job's RAM sampler
(that exits 93 via killed-mem), not the 4 h `timeout` (exits 124; hardSec full = 14400 s), and ctl.py's watchdog RAM floor only pauses and its thermal kill is gpu-group only.
So an outside SIGTERM reached the run-raw task (pueue kill/stop, cancel, or WSL restart); the sender is not provable from kept data (job meta pruned).

## Done in this WP

Died block now names it (`namedKill`); ctl.py run-raw records `killed: SIGTERM ... no cancel requested` as the job reason (needs `gpu:setup` redeploy).

## Follow-up

200 tests took 7757 s, so ~615 tests need about 6.5 h, above the full lane `hardSec` of 4 h (pc-job.ts) and near the 07:00 window end: measure per-test durations (e2e-durations) and raise hardSec / split the full run.
After the redeploy, the next such loss names its sender in `gpu:list` reason.

## Test

tests/repo/e2e-failure-detail.test.ts, tools/gpu-queue/test_ctl.py.
