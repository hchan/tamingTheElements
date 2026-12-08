---
status: done
added: 2026-11-30
sim: no
size: S
---

# pc:gate status: say when the failing test already passes on main

`pnpm pc:gate status` should check whether the failing test(s) already pass on current main (a later commit fixed it) and print "already passes on main <sha>", so a stale freeze is not read as live red. Test: a fixture status with a failed test and a green rerun record.
