---
status: idea
added: 2026-12-11
priority: medium
sim: no
---

# Archon board: short key tap and Announcer.flush (slice E follow-ups)

Two unconfirmed doubts from the Archon result-card slice, now testable with the `__TTE__.board.contest` hook (done: archon-board-contest-test-hook).

1. A key tap shorter than one frame may be lost: the Board scene reads only the held-key set, so "Press any key" on the result card may miss a fast tap. Confirm in a real page (headless Playwright, tap shorter than one frame); fix by also listening for keydown events if it is lost.
2. `Announcer.flush` is never called by the Board scene, so the announcer line on the card may stay queued. Confirm, then call it where the card closes.

Files: `src/game/app/Board.ts` (single writer), its dom test, one e2e spec reusing `tests/e2e/board-contest-card.spec.ts`. No sim change.

Acceptance: a spec that fails without the fix for each confirmed defect; a doubt that does not reproduce is recorded as not a bug and closed with no code change.
