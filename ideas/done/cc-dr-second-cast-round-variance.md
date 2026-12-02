---
status: done
added: 2026-12-01
---

# cc-dr spec second Tornado cast varies between PC rounds

sim: no | size: S

## Problem

The cc-dr spec's second Tornado cast failed with "never dazed the foe" in one PC round and landed in the next, unexplained.

## Proposed fix

Rerun the spec repeatedly on the PC, record the pass rate, and find the cause (cooldown timing, aim, immunity window) before changing the spec.

## Test

Repeat runs before and after any fix; the spec must pass N of N.

## Findings (done)

Cause: the spec, not the sim. The second Tornado did land (the DAZE IMMUNE chip appeared, foe pushed 520 to 541) but its halved daze lasts 25 ticks, and `cast()` read `ccFx()` (view state, updated only on a rendered frame) after each manual `step(1)` with no frame in between. Under load the whole daze could start and end between two renders, so `kind` never read `dazed` ("never dazed the foe"). Before: 1 of 5 first-attempt passes, 2 of 5 red even with a retry (PC job raw-20261202-013355). Fix: `await frames(page)` after each step in `cast()`. After: 5 of 5 with --retries=0 (PC job raw-20261202-021210).
