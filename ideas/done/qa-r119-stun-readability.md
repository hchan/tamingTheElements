---
status: done
added: 2026-11-27
---

# Make the stunned state readable in 1v1 and 2v2 (QA r119 N2, N3)

- N2: in every 1v1 sample a passive player is stunned by tick 250 and spends most early time unable to act. The only cue is a small badge at top-left; Run shows "Can't run: stunned" (`src/game/hud/action-bar.ts`, `RUN_BLOCK_NOTE`). Not a bug, but the "why can't I act" cue is too small.
- N3: in 2v2, when the active hero is stunned the tag slot is greyed "STUN" and the tag does nothing. The first scripted tag during a stun did nothing, so players may read it as a bug.

Plan: a short line near the action bar while the player is stunned ("Stunned: tag and actions locked") and a larger stun badge. Render only. Test: a DOM test for the label text per state (stunned, rooted, not stunned). Verify with a real-game screenshot in 1v1 and 2v2 before calling it done.
