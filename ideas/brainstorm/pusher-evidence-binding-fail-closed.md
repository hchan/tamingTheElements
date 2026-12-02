---
status: idea
added: 2026-12-02
---

# Pusher evidence binding must fail closed

## Problem

With `bindEvidence` on in `tools/ci/pusher.ts`, an unknown tree, a throwing ledger read or a missing `evidencePath` fail OPEN, so the push goes ahead. A binding check must fail closed.

## Proposed fix

When `bindEvidence` is true, each of those three cases returns `kind: 'blocked'` with a named reason. When false or unset, behaviour stays as today (fail open, shadow).

## Test

In `tests/repo/pusher-shadow-evidence.test.ts`: one test per case with `bindEvidence: true`, plus a regression test with `bindEvidence` false.
