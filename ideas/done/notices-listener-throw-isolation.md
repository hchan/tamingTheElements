---
status: done
added: 2026-12-01
---

# Isolate throwing notice listeners

## Problem

One listener that throws stops the remaining listeners and the pending replay in notices.ts.

## Proposed fix

Wrap each listener call in try/catch (console.error) via a deliver helper; iterate a copy of the set.

## Test

Two tests in notices.test.ts: a throwing first listener, and a pending replay with a throwing listener.
