---
status: done
size: S
added: 2026-11-30
---
# training-late-session-handover

Goal: the Training session loads async (training.ts ~line 147); panel mode, ghost and a clip chosen before load are dropped (setMode/setGhost/setClip use `session?.`). On load, push the current panel state into the session.
Files: src/game/app/training.ts (195), src/game/app/training-clip.ts (62, add `flush()` or `onSessionReady()`), new src/game/app/training-clip.test.ts.
Test: unit test: request record+stop with session() undefined, then a session appears, flush -> setClip called with the clip and setMode with playback. Fails without the flush.
Acceptance: test red without the change, gate:fast green; no src/core.

No src/core. No laptop gates; PC via the router or pnpm gpu:* only. Source: planner slices 2026-11-30.
