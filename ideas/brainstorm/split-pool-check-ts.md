---
status: idea
added: 2026-12-08
sim: no
size: M
blocked-by: pool-check* freeze lift
priority: medium
---

# Split tools/ci/pool-check.ts (661 lines)

Measured 2026-12-08: second largest non-test tool file. Same approach as split-pc-gate-ts: pure verdict logic (pacingVerdict and friends) separate from claim-file I/O.

## Test

The existing pool-check tests in tests/repo pass untouched; file-size test stays green.
