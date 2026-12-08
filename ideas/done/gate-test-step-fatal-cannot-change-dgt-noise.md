---
status: done
added: 2026-11-30
sim: no
size: S
---
# gate-test-step-fatal-cannot-change-dgt-noise

Problem: gate logs show `[test] fatal: cannot change to .scratch/dgt-...` lines although the step passes.
Evidence: gate:commit logs from builder runs 2026-11-30.
Proposed change: find the source (likely a test spawning git in a removed temp dir) and silence or fix it.
