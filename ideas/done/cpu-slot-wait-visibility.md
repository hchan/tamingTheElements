---
status: done
added: 2026-11-30
---
# cpu-slot wait visibility

Builders' gate:fast sat 12-30 min in the cpu-slot queue (TTE_CPU_SLOTS default 2, never raised) and their wait loops were killed with exit 143/144, misread as a hang.

Make the wait legible: every 60 s a one-line stderr status with queue position, slot holders with ages and elapsed wait; on SIGTERM/SIGHUP while queued print "still queued, not a failure". No change to slot count or ordering. tools/ci/cpu-slot.ts, tests/repo/cpu-slot.test.ts.
