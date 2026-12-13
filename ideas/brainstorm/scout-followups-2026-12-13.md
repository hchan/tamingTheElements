---
status: idea
added: 2026-12-13
priority: low
---

# Tooling scout follow-ups, 2026-12-13

Unbuilt follow-ups from the 2026-12-13 tooling scouts. Line numbers are approximate; re-check before editing.

1. `tools/assets/integrate-roster24-fx-art.ts`: same non-atomic writes and unvalidated argv as the splash integrate script. Fix: write through `tools/assets/write-atomic.ts` and validate argv first. The art session owns `tools/assets/roster24-art`, so ask it before touching.
2. `src/game/audio/sfx.ts` ~67-68: a `makeContext` that throws or returns undefined re-runs on every gesture forever. Fix: bound the retries or detach the gesture listeners after a failure.
3. `src/game/scenes/Cinematic.ts` ~158: the second `Promise.all(...).then` has no `catch` (unverified: trace what `done` rejects with). Fix: add a `catch` that settles the scene, if a rejection is reachable.
4. `tools/gpu-queue/jobs.ts` ~180: the client-side token `writeFileSync` is non-atomic. Fix: write a temp file and rename, as `ctl.py init` now does.
5. `tools/gen/record-golden.ts`: writes are atomic per file but not all-or-nothing. Fix: stage every temp file first, then rename them all in one pass.
6. `tools/ci/cpu-slot-settles.test.ts` ~84: uses a 40 s poll (low confidence it matters). Fix: shorten the poll or use `tools/ci/wait-until.sh` semantics if it proves slow or flaky.
