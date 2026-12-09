---
status: done
added: 2026-12-02
---
# Test gatePlacement and readsPcGate in tools/ci/nightly-sim.ts

## Problem
`gatePlacement` (reads the gate:commit placement from tools/ci/offload-routes.json, falling back to 'unknown') and `readsPcGate` (per nightly stage file: does it mention pc:gate / pc-gate) have no test. A silent change would make the nightly sim report a wrong gate machine or a wrong pc-gate gap table.

## Proposed fix
Add tests/repo/nightly-sim-gate-placement.test.ts. Both functions take a directory, so use a fixture dir under the worktree .scratch/ (no system temp dir, no I/O outside it).

## Test
gatePlacement: placement found, route missing, placement field missing, missing file, invalid JSON, and the real repo returns a non-unknown value. readsPcGate: mention (colon and dash, any case), no mention, missing file, and the full key set. Mutation: flip a branch in tools/ci/nightly-sim.ts and see a case fail.
