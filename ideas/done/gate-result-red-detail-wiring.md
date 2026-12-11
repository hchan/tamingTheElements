---
status: done
added: 2026-12-02
priority: medium
---
# Wire red detail into gate-result.json

## Problem
`GateResult` and `writeGateResult` now accept an optional `detail` (failing file:line or step), but `tools/ci/gate.ts` was frozen when this landed, so no caller passes it and reds still carry no detail.

## Proposed fix
After the gate.ts freeze lifts, pass the first failing step plus file:line (from the lint/tsc/vitest output) as `detail` through `withGateResult` to `writeGateResult` on a non-zero exit.

## Test
A failing step produces `.scratch/gate-result.json` with `detail` naming it; green runs have no `detail` key.
