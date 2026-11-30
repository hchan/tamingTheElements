---
status: done
added: 2026-11-29
sim: no
size: S
---

# Training dummy can play a replay ghost

Slice of replays-and-training. src/game/app/replay-ghost.ts (ghostAgent) is used only by its test. Add setGhost(agent|undefined) to src/game/app/training-dummy.ts (128 L): while set, the dummy's commands come from the ReplayAgent; idle after the replay ends; clearing returns to the current DummyMode. No new DummyMode member (keeps the panel model untouched). No src/core change (ReplayAgent is imported read-only from the core barrel).
Files: src/game/app/training-dummy.ts, src/game/app/training-dummy.test.ts. Test: ghost commands replayed tick-exact, idle after end, clear restores mode. Acceptance: test fails without the change.
