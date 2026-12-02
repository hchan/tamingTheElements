---
status: done
added: 2026-12-01
sim: no
size: S
---

# redmain status: a corrupt file must not read as idle round 0

`readRedmainStatus` (tools/ci/redmain-fix.ts) returned EMPTY_REDMAIN (idle, rounds 0) when `redmain-status.json` existed but was corrupt, so a red restarted at round 0 and bypassed the 3-round cap and the needs-human stop.

Fix: missing file (ENOENT) stays idle; a parse error or wrong schema returns state `needs-human`, rounds at the cap, reason `redmain-status.json unreadable: <msg>`, and prints one stderr line. Test in tests/repo/redmain-fix.test.ts.
