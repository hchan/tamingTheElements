# coord-state-test-slow-hang

status: done
added: 2026-12-08
sim: no
size: S

tests/repo/coord-state.test.ts hung: showCoord's default unfinished-builders probe ran git worktree list and status in every linked worktree of the repo enclosing the .scratch temp dirs. Stub it in the test.
