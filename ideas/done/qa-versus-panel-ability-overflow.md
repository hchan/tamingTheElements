---
status: done
added: 2026-11-27
---

# Versus panels: ability lines overflow or clip

At 1280x720 on the Versus screen the left "YOU" panel's ability lines ("Fire Blast (Ranged)", "Translucent Flame (Buff)") ran past the panel's right border into the hero grid, and the right "COMPUTER" panel clipped them ("Rock Armour (Bu...", "Rock Pellet (Rang..."). Cause: picker-min-text.css forced the chips to one line (nowrap) for both pickers, and the flex column did not shrink. Fix: in Versus the chips wrap inside the card (scoped to #arcadePick; World Tour keeps its ellipsis). Pinned by tests/repo/versus-panel-ability-wrap-css.test.ts.
