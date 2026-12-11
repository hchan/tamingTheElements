---
status: done
added: 2026-12-11
priority: medium
sim: no
size: S
---

# Archon board: test hook to resolve a contest, for the result-card screenshot

Source: slice E builder report (archon-board-result-card). The result card is wired into the Board scene (unit and dom tested) but has never been seen in a real game: about 14 PC e2e runs of a key-replay round trip never reached a contest (the cursor bounced between the Earth ring and the Nexus).

Goal: add a small test-build-only hook (in `src/game/test-hook.ts` or the Board scene's existing seam) that resolves a pending contest directly, then a headless Playwright spec through the PC router that opens the board, resolves one fight, and saves a screenshot of the card under `.scratch/board-demo/`. Label: long gate (visual). Acceptance: screenshot attached, card text has no banned words.

Related open questions from the same report (unconfirmed in a real page): a key tap shorter than one frame may be lost because the Board scene reads only the held-key set; `Announcer.flush` is never called by the Board scene, so queued announcer lines may never be spoken. File separate slices if the screenshot run confirms them.

## Result (2026-12-11)

Hook `__TTE__.board.contest` is on main (src/game/scenes/Board.ts); spec tests/e2e/board-contest-card.spec.ts passed 3 of 3 on the PC at snapshot fe92d47 of HEAD 2907c7d (the run exited 99 only because the snapshot included a dirty .claude/settings.local.json; see ideas/brainstorm/e2e-router-reuses-stale-job.md).
