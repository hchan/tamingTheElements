---
status: done
added: 2026-12-08
sim: no
size: S
---

# Name the sim prefetch timings in main.ts

`prefetchSimWhenIdle` used bare literals 4000 and 1000. Export `SIM_PREFETCH_IDLE_TIMEOUT_MS` and `SIM_PREFETCH_FALLBACK_MS` with doc
comments; `main.dom.test.ts` asserts and advances timers with the constants instead of 999/1. Behaviour unchanged.
