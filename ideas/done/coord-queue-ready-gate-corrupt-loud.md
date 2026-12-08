---
status: done
added: 2026-12-02
sim: no
size: S
---

# coord:show queue-ready: a corrupt gate-result.json reads as gate:unknown

## Problem

`gateState` in tools/ci/coord-queue-ready.ts (lines 20-28) maps a JSON parse failure (and a non-object value) to `'unknown'`, the same as a missing file or a failed gate. The `unreadable` list (line 30, rendered at line 56) is filled only when a git call throws (line 43); `realQueueReadyIo.read` (line 62) turns a read error into `undefined`, and `gateState` runs inside the try but catches its own parse error. So a truncated or corrupt `.scratch/gate-result.json` is never named anywhere in the `== queue-ready ==` output: the coordinator sees `gate:unknown`, indistinguishable from "no gate run yet".

## Proposed fix

Add `'corrupt'` to `GateState`: returned for a parse failure or a non-object JSON value. `undefined` stays `'unknown'`; green, stale and unknown keep their meaning. Render it distinctly in `formatQueueReady` as `gate UNREADABLE` instead of `gate:corrupt`.

## Test

tests/repo/coord-queue-ready.test.ts: `gateState('{bad', head)` is `'corrupt'`, `gateState(undefined, head)` is `'unknown'`, and the formatted text for a corrupt row differs from an unknown row and contains `gate UNREADABLE`.
