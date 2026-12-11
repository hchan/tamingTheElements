---
status: done
sim: no
size: S
added: 2026-12-08
---

# cpu-slot: use the shared sleep helper

tools/ci/cpu-slot.ts builds `sleep` inline as `(ms) => new Promise((r) => setTimeout(r, ms))` for the SlotWait seam. Import `sleep` from `tools/sleep.ts` instead (as browser-slot.ts and e2e-route-remote.ts do). Same behaviour; the `SlotWait.sleep` injection seam stays. push-main.ts and frozen files untouched.
