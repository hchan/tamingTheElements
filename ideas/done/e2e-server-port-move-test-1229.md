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

Also fixed: the supervisor classified the failure on the preview's `exit`, before its stderr had to be complete, so a late "port in use" line was missed and the same port retried. It now waits for stderr to end, at most 500 ms (`stderrDrainMs`), so a child holding the pipe cannot stall it.

Measured with a forced late line (artificial; not seen with real vite or in the stress runs): under the test's timing the old code gave up after 4 misses, 0.3 s after the first start, so this cannot make H2's 60 s. Estimate from the default delays, not run: 9 misses in a row would exceed 60 s on one port, and it would give up at 20, after about 211 s.

Test: `tests/repo/e2e-server.test.ts` H3 (a fake `lsof` that hangs), H4 (late line), H5 (pipe held open; fails if the wait is unbounded) and "a timed-out wait prints the supervisor log at once".
