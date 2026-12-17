---
status: done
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

## Findings 2026-12-16 (PC repeat x10)

`e2e ran on: PC (queue job raw-20261216-173023-full-594b02, full lane, sha 672f4bd = snapshot of HEAD b7d838f, 2026-12-16T09:55-08:00) -> exit 1`; 168 passed, 2 failed.

- zephra (roster24-pick) 10/10 green and cutin zephra released 10/10: record removed from tools/ci/known-red.json.
- cutin lavax: 9/10 green; repeat8 failed with "timed out after the action timeout waiting for arena ready (scene Arena, views ready)" (page.waitForFunction 30000ms, cutin.spec.ts:63). Record stays open.
- Also seen, not recorded: roster24-pick kindrel failed once (repeat1), same arena-ready 30 s timeout. Both look like first-load/arena-ready flakes under the full lane; next step is to raise or fix the arena-ready wait, not to re-verify.

## Done 2026-12-17

Last bare 30 s arena waits (roster24-pick:19, victory-still x5) now use waitForArena. PC repeat x10, cutin + roster24-pick: 170 passed, 0 failed.
`e2e ran on: PC (queue job raw-20261217-090651-full-f81b4b, full lane, sha b526717 = snapshot of HEAD eebb65e, 2026-12-17T02:02-08:00) -> exit 0`. Lavax record removed from tools/ci/known-red.json.
