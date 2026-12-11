---
status: done
priority: low
added: 2026-12-08
sim: no
size: S
---

# cpu-slot env ms values must be positive numbers

tools/ci/cpu-slot.ts read TTE_CPU_SLOT_POLL_MS, TTE_CPU_SLOT_TIMEOUT_MS and TTE_CPU_LOAD_TIMEOUT_MS with bare Number(); `abc` gave NaN (busy poll, timeouts never true). Use positiveMs from browser-slot-args via an exported `slotWaitMs` helper.
