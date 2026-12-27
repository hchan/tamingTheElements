---
status: done
priority: medium
added: 2026-12-24
---

# Flag blocked-by that names already merged work

## Problem

Ideas whose blocked-by names work already merged on main stay blocked, e.g. mvc-snapback was blocked by mvc-assists-and-tag, whose last slice is on main (f78abd5c0). (mvc-variable-counter is blocked by a different idea, mvc-assist-sim-chain, which is still open.)

## Proposed fix

pool:check --next flags a blocked-by whose slug has a merged commit on main (and treats it as unblocked or prints a stale marker).

## Test

pool-check test: a blocked-by slug with a merged commit is reported stale.

## Outcome

Done 2026-12-23: pool:check --next treats a blocked-by slug merged on main by commit subject `(<slug>)` as done and prints `stale blocked-by <slug> (<idea>)`; test tests/repo/pool-check-deps.test.ts.

## Outcome

Done 2026-12-23: pool:check --next treats a blocked-by slug merged on main by commit subject `(<slug>)` as done and prints `stale blocked-by <slug> (<idea>)`; test tests/repo/pool-check-deps.test.ts.
