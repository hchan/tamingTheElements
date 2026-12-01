---
status: idea
---
# main typecheck red: tests/repo/pc-run.test.ts uses StoredStatus.hourly

Seen 2026-11-30 on main (a7d98f325 after 66dd15ed0 removed the hourly lane): `tsc -b` fails with tests/repo/pc-run.test.ts(7,121) TS2339 Property hourly does not exist on type StoredStatus. Fix: drop hourly, hourlyRawId, hourlyJobId from the `base` object on line 7 if the type no longer has them. Found by builder gate-fast-pc-failure-log-tail; not touched there.
