---
status: idea
priority: low
added: 2026-12-24
sim: no
size: S
---

# magic-freeze-snag-leftovers-1224

Found while building magic-freeze-root-words-1224. Only matters once `MAGIC_ENABLED` is on; none of it was seen in a real game.

- The NO SNAG status card (src/ui/screens/guide-data.ts) says "after being snagged", but a Freeze grants the same root immunity.
- A Freeze victim still shows the rope look and ROOTED pop (src/game/fx/defence-fx.ts) and plays the rope sound.
- The FREEZE chip has no real-game screenshot.

Files: src/ui/screens/guide-data.ts, src/game/fx/defence-fx.ts

Test: card wording with the switch on and off; a headless screenshot of the FREEZE chip

Acceptance: no rope wording for a Freeze with magic on; magic off unchanged
