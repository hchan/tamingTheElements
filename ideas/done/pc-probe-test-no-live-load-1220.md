---
status: done
priority: medium
added: 2026-12-20
---

# pc-probe test must not depend on the live machine load

Goal: tests/repo/pc-probe.test.ts gives the same verdict at any host load.

Cause: the probe script reads `load1` and `mem_kb` from `/proc/loadavg` and `/proc/meminfo`; the tests run it locally, so a loaded Linux host could report `busy/load` or `busy/ram` instead of the expected `broken` verdicts (it failed once under load, passed later on main).

Change: the probe script reads those files under `$TTE_PROBE_PROC` (default `/proc`, production unchanged). The test's `beforeEach` points it at a calm fake dir, and a new case pins a faked high load (busy/load) and a faked low load (up).

## Outcome

Done: tools/ci/pc-probe.ts reads load and RAM from TTE_PROBE_PROC when set; tests/repo/pc-probe.test.ts injects them so the host load cannot decide the verdict.
