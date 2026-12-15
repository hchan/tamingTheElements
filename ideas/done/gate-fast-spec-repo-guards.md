---
status: done
priority: high
sim: no
added: 2026-12-15
---
# Spec-only changes must run every tests/repo guard that scans tests/e2e

On 2026-12-14 specs added under tests/e2e/ broke touched-specs (orphans, durations) and e2e-inline-raf-guard and main went red.
gate:fast already runs the whole repo project for any non-src change; the gap was the merge:queue cheap check, whose ratchet table
(`RATCHET_TESTS_BY_PATH` in tools/ci/merge-queue-pure.ts) listed only some guards. Fix: one `E2E_SCAN_TESTS` list selected for any path under tests/e2e/.
Test: tests/repo/merge-queue-e2e-scan-ratchets.test.ts.
