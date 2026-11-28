---
status: in-progress
added: 2026-11-12
---

# Archon II-style bits

Design inspiration (owner): Archon II flavour on top of the SF/MvC feel: element advantage by terrain and time of day, a strategic layer around the fight, summon-like tag entrances. Needs design in FUN-DESIGN before any sim work.

## Findings (2026-11-28, first step: audit against what is built)

Archon II has four bits; three are already in the game, one is not:

| Archon bit | Status | Where |
|---|---|---|
| Terrain gives element advantage | Built (Arcade): stage element, 3-5 seeded patches, per-element bonus, capped | FUN-DESIGN 2.15, `arcade/terrain.ts` |
| Time of day (luminance) shifts advantage | Partly: weather (2.14) is cast on demand and swaps modifiers and terrain, but nothing cycles by itself; no slow "day" arc across a match or tour | FUN-DESIGN 2.14 |
| Summon-like tag entrance | Built: 2v2 tag with entrance attack | FUN-DESIGN 2.6, `arcade/tag.ts`, `tag-entry.ts` |
| Strategic board around the fight | Not built; already filed | `archon-board-layer.md`, `archon-board-ai.md` |

Design decision: do not start the board. The cheapest Archon-flavoured gap is a passive luminance cycle that lives in the tour
and the view first (no sim change): the World Tour already visits element locations in order (`sf-world-map-tour.md`), so the
"time" can be the tour step, tinting the sky and nudging the pre-fight line ("Fire is strong tonight"), before any sim number moves.
Sim work (a luminance slot, per-hero modifiers) is only worth it if the view-only version proves readable.

Slices filed under ideas/brainstorm/: `archon-luminance-tour-view.md`, `archon-luminance-sim-slot.md`,
`archon-board-paper-prototype.md`. The existing board ideas stay blocked on the paper prototype.
