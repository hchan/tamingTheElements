---
status: done
added: 2026-12-29
priority: high
class: bug
---
# e2e-server: a lost internal port waited on lsof before the preview moved

The 08:00 push (2026-12-29, 0abc401) was refused: `tests/repo/e2e-server.test.ts` H2 failed at 60450 ms in the Mac checks and passed on the PC.

## Outcome

**The cause of that 60 s failure is not established.** The saved gate output ends before vitest's failure details (it seems the gate was stopped around 08:00), so the supervisor log is lost. The other 18 tests in the file took about 23 s together, so the machine was not simply slow. 234 stress runs of the port move (4 at a time, load about 20) had no slow or misread case (max 1.6 s).

Fixed, a real defect on the same path: with the hold front on, the supervisor awaited `lsof` and `ps` (20 s limit each, per holder) before moving the preview, and asked about its own public port instead of the taken internal one. The PC has no `lsof`, so only the Mac paid. Now it asks about the taken port and moves without waiting. With one holder the old wait is at most about 40 s, so this alone does not explain 60 s.

A timed-out wait in the test now prints the supervisor log at once, so a run that is cut off keeps it.

Still open, seen by reading only: the supervisor classifies the failure on the preview's `exit`, which Node may emit before its stderr is read; the port would then not move.

Test: `tests/repo/e2e-server.test.ts` H3 (a fake `lsof` that hangs; fails on the old code) and "a timed-out wait prints the supervisor log at once".
