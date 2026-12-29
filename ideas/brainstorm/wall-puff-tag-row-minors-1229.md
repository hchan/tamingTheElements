---
status: idea
added: 2026-12-29
priority: low
sim: no
---

# Minors from the review of the wall dust and HUD resize work

Read from the code; none of the three was seen as a fault in a picture.

1. A wall-bounce puff takes 10 images (`PUFF_LOBES` in `src/game/fx/cc-view-painters.ts`) out of the 96 that all the
   status marks share (`MAX_CC_PARTS_TOTAL`). The comment above `CC_TIER_CAPS` in `src/game/fx/cc-fx-parts.ts` says four
   heroes at the full tier stay under the total, and does not count puffs. With four full heroes and a puff, the puff or
   some marks are dropped. Fix the comment, and give puffs their own allowance if the drop matters.
2. A puff on the top or bottom wall ignores the `out` column of `PUFF_LOBES` (`drawPuff`, the `dir === 0` branch), so the
   cloud sits on the wall line instead of staying on the play side, as it does on a side wall.
3. The tag rows' positions (`tagLayout` in `mountTagView`, `src/game/hud/tag-view.ts`) are computed only at mount. After a
   window resize the words re-size but the rows keep the old spacing and placing.
