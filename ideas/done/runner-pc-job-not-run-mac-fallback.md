---
status: done
added: 2026-11-30
sim: no
size: S
---

# runner-pc-job-not-run-mac-fallback

## Problem
When a PC gate job is "not run" (exit 93, 94 or 97) after the probe passed, `gate:fast` still runs the whole gate on the Mac. Owner rule (2026-11-29, "PC busy is fine"): wait for the PC, never fall back to the Mac.

## Evidence
- tools/ci/gate-pc.ts:81 `if (NOT_RUN_RCS.includes(rc)) return fall(...)`; `fall` (gate-pc.ts:60-63) prints "gate ran on: Mac (fallback: ...)" and returns `undefined`.
- tools/ci/gate-fast.ts:99-100: `const rc = await runOnPc(...); if (rc !== undefined) return rc;` then falls through to the local steps.
- NOT_RUN_RCS = [93, 94, 97] at tools/ci/pc-gate-logic.ts:92. The same fall-back also fires at gate-pc.ts:90 (PC wait over PC_WAIT_MS) and :93 (any thrown error).

## Proposed fix
When the PC was reachable (`queue.ready()` true) and the job was not run or timed out, resubmit or exit with a distinct "PC job not run" code instead of returning `undefined`. Keep the Mac fallback only when the PC is unusable up front (ready() false) and only if the owner rule allows it; state the chosen policy in docs/TESTING.md.

## Test that fails without it
In the gate-pc unit tests, stub `queue.ready()` true and `poll()` returning 94: assert `runOnPc` does not return `undefined` (today it does, so gate-fast runs on the Mac).
