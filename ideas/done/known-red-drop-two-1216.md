---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Record known-red drop attempt (known-red-drop-two-1216)

NOT DONE: the two entries in tools/ci/known-red.json (cutin lavax, roster24-pick zephra) stay open.

Evidence: `pnpm e2e -- tests/e2e/cutin.spec.ts tests/e2e/roster24-pick.spec.ts --repeat-each 10` was queued through the router
(PC queue job 20261216-144535-full-5251da, cpu-full lane, high priority as a retry of a recorded red). After the 50 minute
limit (`wait-until` exit 124) the job was still queued: no `e2e ran on:` line, no pass counts. The PC probe at start showed the
router queue busy (6 queued). The job's snapshot sha was 24cb497 (HEAD was c6d9847), so an exit 99 on a late result is possible.

Next: rerun the 10x when the PC queue is short (or check the job result raw-20261216-144535-full-5251da if it finishes), then drop the entries.
