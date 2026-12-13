---
status: done
added: 2026-12-13
priority: medium
---

# Split AppFlow screens out of flow.ts

`src/game/app/flow.ts` was 476 lines with a 370-line `screens()`. The screen builders (new game, cinematic, battle, results, save retry)
now live in `src/game/app/flow-screens.ts` as functions over a `FlowCtx` (deps, shared `FlowState`, session, seed, recording). `AppFlow`, `FlowDeps`,
`RETRY_SAVE_ID`, `CINEMATIC_ID` and the flow-helpers re-export stay exported from `flow.ts`. No behaviour change; flow.ts is now 38 lines.
