---
status: done
added: 2026-12-02
---

# Test nightly-sim seedPcGate

## Problem

`seedPcGate` (tools/ci/nightly-sim.ts) seeds the frozen PC-red verdict the gate-red scenario depends on, but no test pins what it writes. A change that dropped `state`, `sha`, `freeze` or `failed` would make the simulated night pass or fail for the wrong reason, a silent check. It only ever writes red; the test must also show it never writes a green and touches no other file in the status dir.

## Proposed fix

Add tests/repo/nightly-sim-seed-pc-gate.test.ts using fixture dirs under the worktree `.scratch/` (statusDir is a parameter, never real state). No source change.

## Test

Cases: exact red payload for the given sha and time; one-line JSON with trailing newline; never state green; replaces an existing green or red file at the same path with this red (documented behaviour of a sim-only statusDir); writes only pc-gate-status.json. Mutation: change `state: 'red'` to green and a case must fail.
