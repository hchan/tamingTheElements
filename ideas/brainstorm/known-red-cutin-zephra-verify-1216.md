---
status: idea
added: 2026-12-16
sim: no
priority: medium
---

# Verify cutin lavax and roster24-pick zephra on the PC, then drop their known-red records

The 180 s timeout fix is already on main (1791bfe02, known-red-timeout-fix-1216). Two attempts to prove it (known-red-drop-two-1216 and known-red-records-cleanup-1216) only got their jobs queued on the PC (raw-20261216-144535-full-5251da, raw-20261216-152123-short-eb0022); no `e2e ran on:` line came back within 50 and 15 minutes.

goal: when the PC queue is short, run `pnpm e2e -- tests/e2e/cutin.spec.ts tests/e2e/roster24-pick.spec.ts --repeat-each 10` through the router (or read the result of the jobs above), and on green quote the `e2e ran on:` line and set both entries in tools/ci/known-red.json to `fixed` or delete them.
files: tools/ci/known-red.json
test: tests/repo/known-red-ideas-exist.test.ts
acceptance: both specs green 10x on PC, entries removed with the quoted evidence in the commit
sim: no
