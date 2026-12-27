---
status: done
added: 2026-12-27
priority: medium
sim: no
---

# Damage numbers side by side read as one number

Seen in a World Tour screenshot (unpictured-screens-1227): "30" and "109" and "145" on one line read as "30109145". The pictures were
taken in stepped mode, so measure first whether it happens at normal speed.

- Measure: over seeded 1v1 and 3v3 fights, how often two numbers alive at once sit on the same line closer than a digit's width.
- If it is rare (under 1% of numbers), close this with the figures. If not, space by the number's drawn width.
- Test: a unit test with the measured collision that fails on the old spacing.

## Outcome

Fixed (2026-12-27): damage numbers now keep at least a digit between each other, sized from the two glyph heights (`numberGapX` in
`src/game/hud/damage-number-math.ts`). `NUMBER_POP_GAP` is unchanged for defence words and the aura view. Grey numbers use the wider
gap against white, gold and grey ones; a new gold number is placed once, at spawn, clear of other gold and white ones, on screen
and between the top bar and the action bar. Tests: `src/game/hud/hud-numbers.test.ts`, `src/game/fx/shock-numbers.test.ts` and
`src/game/hud/damage-number-math.test.ts`; the measured cases failed on the old code.

Counted in the simulation, same seeds before and after. Glyph widths and ink boxes are **estimates** from the Georgia Bold font tables
plus the stroke; nothing was measured in a browser.

| fights | in a same-line pair | in a pair of 100 ms or more | the same, not counting white+white | overlapping pairs |
| --- | --- | --- | --- | --- |
| 1v1, 20 | 17.7% to 13.9% | 6.7% to 4.9% | 2.1% to 0.3% | 122 to 107 |
| 3v3, 20 | 24.5% to 14.2% | 11.1% to 4.0% | 7.3% to 0.3% | 272 to 204 |
| 1v1, 100 | 17.4% to 13.1% | 5.5% to 3.4% | 2.5% to 0.4% | 583 to 511 |
| 3v3, 100 | 23.2% to 13.6% | 10.3% to 4.0% | 6.7% to 0.4% | 1383 to 1053 |

- The target (the 100 ms share at least halved) is met in 3v3 and over both together at 100 fights, not in 1v1 (down 39%): what is left
  there is mostly two white numbers, which were left alone on purpose.
- White and gold pairs are not fixed: a white number that appears after a gold one does not move. In 1v1 (100 fights) such pairs of
  100 ms or more went from 8 to 13 and overlapping ones from 28 to 29; in 3v3 from 36 to 34 and 126 to 99. One screenshot shows a
  white "9" over a gold "103".
- Numbers past a screen side or over the health bar band did not go up.
- Screenshots: one live 3v3 run on the PC at normal speed (temporary spec, removed). Gold "11" and "115" stand side by side with a clear
  gap. No grey number was on screen in the five pictures, so grey spacing was not seen.
- Method (the script is not committed, being neither small nor typed): headless seeded Arcade fights with scripted AI (level 3, hero
  level 1, seed base 1227), the real damage events through `EventFx`, the shock layer's white and gold numbers, `HudNumbers` for the
  grey ones and the pan-camera framing, at 50 Hz. A number counts while its alpha is 0.3 or more. "Same line" is vertical overlap of
  over half the glyph height with a horizontal gap under one digit width.
- Not covered: a gold number that grows by merging is not placed again, the punch-in scale is ignored, how far numbers move from their
  victim was not measured, and call-outs, combo readout, super cut-in, KO zoom, wide screens and 60 fps are not in the count.
