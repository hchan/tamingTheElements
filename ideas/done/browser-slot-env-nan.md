---
status: done
added: 2026-12-01
---

# browser-slot env NaN never times out

## Problem

`tools/ci/browser-slot.ts` read `TTE_BROWSER_SLOT_TIMEOUT_MS` and `TTE_BROWSER_SLOT_POLL_MS` with `Number()`. A value like `abc` gave NaN, so `t - start >= NaN` was never true and the slot wait hung forever; an empty string gave 0.

## Proposed fix

`positiveMs(raw, fallback)` in the same file: finite and positive, otherwise the default.

## Test

`tests/repo/browser-slot.test.ts`: bad values fall back to the default and `acquireAny` returns at the timeout.
