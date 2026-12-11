---
status: idea
added: 2026-12-11
priority: medium
sim: no
size: S
---

# Archon board: test hook to resolve a contest, for the result-card screenshot

Source: slice E builder report (archon-board-result-card). The result card is wired into the Board scene (unit and dom tested) but has never been seen in a real game: about 14 PC e2e runs of a key-replay round trip never reached a contest (the cursor bounced between the Earth ring and the Nexus).

Goal: add a small test-build-only hook (in `src/game/test-hook.ts` or the Board scene's existing seam) that resolves a pending contest directly, then a headless Playwright spec through the PC router that opens the board, resolves one fight, and saves a screenshot of the card under `.scratch/board-demo/`. Label: long gate (visual). Acceptance: screenshot attached, card text has no banned words.

Related open questions from the same report (unconfirmed in a real page): a key tap shorter than one frame may be lost because the Board scene reads only the held-key set; `Announcer.flush` is never called by the Board scene, so queued announcer lines may never be spoken. File separate slices if the screenshot run confirms them.

Status 2026-12-11: hook shipped on main (`__TTE__.board.contest` in src/game/scenes/Board.ts); spec tests/e2e/board-contest-card.spec.ts is awaiting a PC rerun after its latest edits (835fb0441), so this idea stays here until that run passes.
