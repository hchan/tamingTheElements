---
status: done
added: 2026-12-23
priority: medium
class: bug
size: S
---
# pc:probe counts stale Mac waiter tickets as live (pid reuse)

`pc:probe` reported a Mac waiter that had been waiting for 551.6 h. Its ticket, `cpu-wait-1029.lock` under `<git common dir>/tte-cpu-slots`, dates from 2026-11-30, and the worktree that made it no longer exists. After the Mac restarted, pid 1029 was given to an unrelated process, so `readMacSide` in `tools/ci/pc-probe-waiters.ts` sees `pidAlive(o.pid)` as true. Measured on 2026-12-23: 123 `cpu-wait-*.lock` tickets (74 from Nov 30, 24 from Dec 1, 14 from Nov 29, 8 from Dec 11, 2 from Dec 10).

Fix: a ticket counts as live only when its pid is alive AND the process started before the ticket was written (`ps -o lstart= -p <pid>`), or when the ticket is younger than a cap (for example 24 h). Have cpu-slot sweep the tickets that fail this check, removing only dead or reused-pid tickets and never a live one.

Test: a fixture ticket that is older than its pid's process start time is reported as stale, and a fresh ticket with a live pid is still counted.

## Outcome

Fixed: `tools/ci/pid-reuse.ts` (`ticketLive`: pid alive AND started before the ticket, via `ps -o etime=`; `sweepStaleTickets`) is used by `readMacSide` and swept by `acquireSlot` in cpu-slot. Test: `tests/repo/pc-probe-stale-waiter.test.ts`. `pc:probe` Mac waiters 2 (552 h, 562 h) before, 0 after.
