---
status: done
added: 2026-12-18
priority: low
---

# Pin the 200-flag boundary in replay validate

## Goal

The mutant `flags.length > 200` to `> 201` in `src/core/replay/validate.ts` survives mutation testing: no test sits on the boundary.

## Files

- `src/core/replay/validate.ts` (no change expected)
- a new `tests/**/validate-flags-boundary-audit.test.ts` (name it with the `-audit` suffix used by the other audit tests)

## Test

Build a replay with exactly 200 flags and expect it to validate; build one with 201 flags and expect the rejection the code produces today. Assert the exact result, not just truthiness.

## Acceptance

- The `> 201` mutant fails the new test.
- No change to `src/core`, no golden or SIM_VERSION impact.
