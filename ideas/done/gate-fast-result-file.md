---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Builders write the gate:fast result to .scratch/gate-result.json

Builders write their gate:fast exit and result to .scratch/gate-result.json so the coordinator can queue without re-reading reports.
merge:queue can read it (sha, exit code, time) and warn when the sha is stale.
Test: file written by the gate, stale sha detected.

Sim: no

Done (writer side): tools/ci/gate-result.ts, called from gate-fast.ts. Follow-up: merge:queue reading it (isStale) is a separate slice.
