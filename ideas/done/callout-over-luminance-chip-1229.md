---
status: done
added: 2026-12-29
priority: medium
class: bug
---
# Rising call-outs can draw over the time-of-day chip

A call-out over a fighter (BREAK FREE, PARRY ...) had a ceiling at the HUD scrim and status chips only, not at the time-of-day chip (HUD y 146 to 174, x about 310 to 540). Keep the words off the chip. Drawing only.

## Outcome

Confirmed in a real 1280x720 fight: a PARRY word spanned HUD y 122 to 161 across the chip's "Evening: Earth favoured". `ceilUnderChip` (`src/game/fx/pop-lanes.ts`) now makes the chip's box part of the ceiling for a word that would touch it, for the defence call-outs and the HEAL and SNAG words. A word that starts clear above the chip stays there. Test: `src/game/fx/callout-over-luminance-chip.test.ts`.

Trade-off: a fighter near the top of the arena can have the word over its head, because the status chips leave no room above the time-of-day chip. Damage numbers are unchanged.
