---
status: done
added: 2026-11-30
---

# nightly:diagnose prints the PC-gate line and stops telling builders to run gate:commit

`pnpm nightly:diagnose` prints one PC-gate line (label, first red sha, failing stage, up to 5 failing files, age) from the push status `pcGate` or the PC gate status file, reusing tools/ci/nightly-pc-gate.ts. Label only: exit codes 20/21/0 and needsFix are unchanged. The brief no longer says to run gate:commit (it runs on the Mac, pc:gate on the PC, so they can disagree); it points to the PC-gate line and the nightly logs.
