---
status: done
added: 2026-12-02
---

# Pusher: opt-in binding of the evidence verdict (slice 5h of rearch-evidence-and-single-pusher)

## Problem

`tools/ci/pusher.ts` only prints a shadow evidence line (`evidence (shadow): would refuse: ...`); the ledger verdict never changes a push. To move toward a single evidence-bound pusher there must be a switch that lets the verdict block, without changing any current caller.

## Proposed fix

Add `bindEvidence?: boolean` (default false) to `PusherDeps`. When true, `evidencePath` is set and `explainPush` returns a non-empty list, `pushLocked` does not push and returns `{ kind: 'blocked', reason, lease, reasons }` (new optional `reasons` field on `PushOutcome`). When false or unset, behaviour stays byte-identical. An unknown tree or a failing ledger read does not block (fail open, as in shadow mode). No caller sets it yet; turning it on per caller is a later slice.

## Test

In tests/repo/pusher-shadow-evidence.test.ts: (a) bind true plus a refusing ledger: no push, reasons returned; (b) bind false plus the same ledger: pushes as today; (c) bind true plus a clean ledger: pushes. Case (a) fails against the unmodified pusher.ts.
