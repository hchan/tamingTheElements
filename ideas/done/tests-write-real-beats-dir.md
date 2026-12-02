---
status: done
added: 2026-12-01
sim: no
size: S
---

# Tests write into the real beats folder

A stray `dashx.json` (exit 7) sits in the real beats folder (`.git/tte-gate/beats`). tests/repo/tte-run.test.ts used `beatsDir()` and wrote there. Add a `TTE_BEATS_DIR` override to tools/ci/beats.ts and tte-run.sh, point the test at a temp dir under `.scratch/`, and add a repo test that fails when a test file references `beatsDir` without setting the override.
