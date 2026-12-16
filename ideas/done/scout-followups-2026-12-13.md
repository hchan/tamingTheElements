---
status: done
added: 2026-12-13
priority: low
---

# Tooling scout follow-ups, 2026-12-13

Unbuilt follow-ups from the 2026-12-13 tooling scouts. Line numbers are approximate; re-check before editing.

1. `tools/assets/integrate-roster24-fx-art.ts`: same non-atomic writes and unvalidated argv as the splash integrate script. Fix: write through `tools/assets/write-atomic.ts` and validate argv first. The art session owns `tools/assets/roster24-art`, so ask it before touching.
2. `src/game/audio/sfx.ts` ~67-68: a `makeContext` that throws or returns undefined re-runs on every gesture forever. Fix: bound the retries or detach the gesture listeners after a failure.
   CLOSED: `MAX_CONTEXT_FAILURES` caps retries and detaches at src/game/audio/sfx.ts:45,72 (commit 1b6dd5fef).
3. `src/game/scenes/Cinematic.ts` ~158: the second `Promise.all(...).then` has no `catch` (unverified: trace what `done` rejects with). Fix: add a `catch` that settles the scene, if a rejection is reachable.
   CLOSED, no rejection reachable: `done` only resolves (src/game/scenes/Cinematic.ts:152-158, src/game/app/game-handle.ts:14-20) and `teardown.settled` starts as `Promise.resolve()` (src/game/platform/test-hook-support.ts:50).
4. `tools/gpu-queue/jobs.ts` ~180: the client-side token `writeFileSync` is non-atomic. Fix: write a temp file and rename, as `ctl.py init` now does.
   CLOSED: `saveToken` uses `writeAtomic` at tools/gpu-queue/jobs.ts:190-191 (commit cb20f4b27).
5. `tools/gen/record-golden.ts`: writes are atomic per file but not all-or-nothing. Fix: stage every temp file first, then rename them all in one pass.
   CLOSED (2026-12-14): `commitAll` in tools/gen/record-golden.ts:~146-167 stages every `.new`, backs up to `.bak`, renames all, and rolls back on failure.
6. `tests/repo/cpu-slot-settles.test.ts` ~84: uses a 40 s poll (low confidence it matters). Fix: shorten the poll or use `tools/ci/wait-until.sh` semantics if it proves slow or flaky.
   CLOSED, not a problem (2026-12-14): tests/repo/cpu-slot-settles.test.ts:~84 is a 40 s deadline polled every 100 ms, so it returns as soon as the line appears.

Item 1 stays with the art session (owner of `tools/assets/roster24-art`); closed here as out of scope for the coordinator, to be refiled by that session if still wanted.
