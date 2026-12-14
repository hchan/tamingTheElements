---
status: done
added: 2026-12-14
priority: high
---

# Push slots: push S on re-verify evidence when the nightly is new-red

tools/ci/push-slot-reverify.ts plus push-slot.ts (slot 23 at the new-red refusal, slots 02/05 before the second-chance route): push via pushThroughPusher and dispatchPages (import only from frozen nightly-push.ts). Depends on t1.

Part of the permanent push-deadline fix (owner 2026-12-14: "make it a permanent fix" after origin/main sat 58 h unpushed). Plan: Opus planner, 2026-12-14.
