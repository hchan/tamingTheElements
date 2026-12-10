---
status: done
priority: low
added: 2026-12-08
---

# Roll to cross an opponent (mvc-roll-cross-slice)

A dash pressed toward a foe within ROLL_TRIGGER_PX is a roll that lands ROLL_LAND_PX behind it: no i-frames, no attack cancel, longer recovery and cooldown. Arcade only, SIM_VERSION 150, `ArcadeE.rollMark`.

Result: NO-GO, shipped OFF (`ROLL_ENABLED` false in `src/core/data/arcade.ts`). balance:compare (cooldown 70/recovery 14, then 120/22): 1v1 moved 2-3 heroes past the 5 pp tolerance, 2v2 moved 6-7; the 2v2 baseline already fails with the roll off (brazgor, kindrel, wispera), so it is also stale. Heroes were not retuned.

## Remaining
- Super jump (the other half of mvc-dash-roll-cancel).
- Turn the roll on: re-record the 2v2 baseline on main first, then retune only roll cooldown/recovery (rounds 2 and 3 were not run), then set `ROLL_ENABLED` true and re-record goldens.
- A roll cue (no new events were added). AI use of the roll: ideas/done/roll-ai-dark.md (dark). Training frame data: ideas/done/roll-training-frame-data-row.md.
