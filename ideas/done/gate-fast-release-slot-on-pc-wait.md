---
status: done
added: 2026-12-01
---

# gate:fast must not hold a cpu-slot while waiting on a PC gate:commit

## Problem

Two `gate:fast` runs held both Mac cpu-slots for 40+ min at 0% CPU while waiting on a PC that had gone down (wait cap PC_WAIT_MS = 60 min). The release hook (`beforeWait` -> `releaseCpuSlotFromEnv`, cross-process release verified to work) landed at 09:22 on 2026-12-01 and runs only after `ready()`, `prepare` and `submit`; those ssh steps, and the whole wait, had no down check, so a PC that died mid-wait was waited out for the full hour. Runs started on pre-release code held the slot for the whole wait.

## Proposed fix

`runOnPc` gets `onPcUsable` (called right after `ready()` is true: no Mac fallback follows, so the slot is freed before prepare/submit can hang) and `down` (checked at most every PC_DOWN_CHECK_MS during the wait via gate-pc-down.ts `checkPcDown`; a down verdict cancels the job and returns the not-run code 94).

## Test

tests/repo/gate-pc-slot-release.test.ts: release happens before prepare and submit; a down verdict mid-wait ends the wait within 3 check intervals with 94 and cancels the job. Both fail without the change.
