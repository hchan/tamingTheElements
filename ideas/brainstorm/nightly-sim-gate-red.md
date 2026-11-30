---
status: idea
added: 2026-11-30
sim: no
size: small
---
# nightly-sim-gate-red

Slice of the nightly simulation harness epic: a `gate-red` scenario in `tools/ci/nightly-sim.ts` (stub-gate mode only). The night's e2e is green but the tested commit carries a committed `tests/sim-injected-gate-red.mjs` that exits 1, so the 02:00 `gate:commit` fails.

Expected: pushed:false, blocker "gate:commit failed on the tested commit", gateTail present, `nightly-push-gate.log` written, scratch remote unchanged, diagnose needsFix (exit 20) with `gate:` lines in the brief, fix dry-run exit 0.

Later slices (not here): real gate, tiny tree, pc-gate fixture.
