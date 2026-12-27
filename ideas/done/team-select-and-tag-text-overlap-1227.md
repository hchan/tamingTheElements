---
status: done
added: 2026-12-27
priority: medium
---

# Team select and tag text: two overlaps

Seen in the team fight play check (`team-fight-play-check-1227`).

1. Versus team select, scrolled: the rows behind show to the left and right of the sticky subtitle. The subtitle needs a
   full-width backing.
2. Team fight: the rising "SINDAROSA IN!" text brushes the orb row under the life bar.

Done when both are clear at 1280 and 1024 wide in real-game pictures, each with a test that fails without the fix.

## Outcome

1. The intro line under "Versus" (`#arcadeIntro`, `src/ui/styles/main/11-picker-layout.css`) is a full-width opaque strip with a gold
   edge, black with a white edge in high contrast. It adds no height and no other screen uses that id.
   Test: `src/ui/screens/arcade-intro-backing.dom.test.ts`.
2. The tag-in call now stops `ORB_CLEAR_GAP` under the orb row of its side (`placeCall`, `src/game/hud/tag-fx.ts`), and is placed at the
   size it is drawn at, so the pop-in does not reach over the row. When the entering hero is very high, the call therefore sits over
   the hero for its short life. Test: `src/game/hud/tag-call-orbs.test.ts`.

Before and after pictures were taken on the PC at 1280 and 1024 wide (2v2 and 3v3, both sides).
