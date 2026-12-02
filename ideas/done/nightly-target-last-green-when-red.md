---
status: done
added: 2026-12-02
---

# A red PC gate makes the nightly test tip of main, fail the precheck and never run

## Problem

Nights 2026-11-30 and 2026-12-01 recorded not-run "precheck failed at <sha>; not submitted": with the PC gate red, `chooseTarget` fell back to tip of main (the last green was over 6 h old), the Mac precheck failed, no full e2e ran and nothing could be pushed.

## Proposed fix

`chooseTarget` takes `gateRedSha`. When set and an ancestor PC green with a known age exists, that green is the target whatever its age, no precheck, and the reason logs `last PC green <sha> (age N h) because gate red at <sha>`. No green on main: tip with precheck as before. Gate green: unchanged.

## Test

tests/repo/nightly-target-gate-red.test.ts.

## Follow-up

`targetInput` in tools/ci/nightly-e2e.ts must set `out.gateRedSha` from `pc-gate-status.json` (`state === 'red'`, `sha`); that file was out of scope for this WP (frozen to another builder). See idea nightly-target-wire-gate-red.
