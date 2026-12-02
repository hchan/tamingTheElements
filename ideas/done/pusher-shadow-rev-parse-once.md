---
status: done
added: 2026-12-02
---

# Pusher: resolve the tree once per push (shadow judge and bindingReasons)

## Problem

`tools/ci/pusher.ts` resolves the tree with `git rev-parse` twice per push: once in the shadow judge and once in `bindingReasons`. If the tree moves between the two calls, the two verdicts can disagree (the shadow log says one thing, the binding blocks or allows on another).

## Proposed fix

Resolve the tree once per `pushLocked` and pass the same value to both the shadow judge and `bindingReasons`. Behaviour is otherwise unchanged.

## Test

In tests/repo/pusher-shadow-evidence.test.ts: a fake `run` counts the `rev-parse` calls per push; expect exactly 1 with `bindEvidence` true and `evidencePath` set. Fails against the current pusher.ts (2 calls).
