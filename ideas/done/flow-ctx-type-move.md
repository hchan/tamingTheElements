---
status: done
added: 2026-12-15
priority: low
---

# Move FlowCtx to a leaf module

flow-results.ts imported `FlowCtx` from flow-screens while flow-screens imports persist/resultsScreen from flow-results (a cycle). Moved `FlowDeps`, `Pending`, `FlowState` and `FlowCtx` into the leaf `src/game/app/flow-ctx.ts` (flow-kit.ts is a vitest helper, so not usable); flow-screens re-exports them.
