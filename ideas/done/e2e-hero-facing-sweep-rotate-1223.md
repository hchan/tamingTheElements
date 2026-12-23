---
status: done
priority: high
added: 2026-12-23
size: S
sim: no
class: chore
---
# hero-facing-sweep: rotate heroes by UTC day

tests/e2e/hero-facing-sweep.spec.ts is the slowest e2e spec (1021 s in tools/ci/e2e-durations.json). Run a rotating subset by UTC day (hero index mod 4), all heroes under TTE_E2E_FACING_FULL=1 (added to E2E_FULL_FLAGS). The contact sheet builds from the heroes that ran.

## Outcome

Rotation by UTC day (hero index mod 4; all heroes under `TTE_E2E_FACING_FULL=1` or a SHOT_DIR run, flag added to `E2E_FULL_FLAGS`); the contact sheet builds from the heroes that ran and asserts at least one ran. Tier P2 (tools/ci/test-tiers.json); the spec is not named in the nightly sets, so it runs wherever the tier lists place it, and the weekly rest run sets the flag. Measured on the PC: before (main) job 20261223-071148-short-320e63, 6 tests, 248 s (the 1021 s in e2e-durations.json is stale); after, job 20261223-071714-short-73ae9e, 2 tests (one hero plus the sheet), 46 s. Full set (6 tests) stays about 248 s weekly.
