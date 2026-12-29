---
status: done
added: 2026-12-29
priority: medium
class: bug
---
# Damage numbers can cross the time-of-day chip

Follow-up of callout-over-luminance-chip-1229, which left damage numbers unchanged. Find out whether ordinary hits reach the chip and, if so, keep the numbers readable. Drawing only.

## Outcome

Confirmed in a real 1280x720 fight on the PC: a plain-hit number "16" on a jumping fighter (about 75 px off the floor) drew under the chip's "Evening: Earth favoured", and neither read cleanly. A number whose path would cross the chip now floats up to the chip's lower edge instead: the white pops and gold numbers (`src/game/fx/shock-numbers.ts`, reusing `orbDrop`) and the scaled and counter numbers in the Hud (`src/game/hud/hud-numbers.ts`, reusing `ceilUnderChip`). It rises as far as before, from lower down. Numbers beside the chip or well below it are unchanged. Test: `src/game/fx/damage-number-over-luminance-chip.test.ts`.

Trade-off: a fighter near the top under the chip has its number over its head or body.
