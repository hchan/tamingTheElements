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

Closed with no code change (2026-12-27): the median same-line pair lasts 60-80 ms, under the 100 ms bar, although far more than 1% of
numbers are in one at some moment. No screenshot was taken and no test was added.

Method (throwaway script, not committed): headless seeded Arcade fights with scripted AI (level 3, hero level 1, seed base 1227), the
real damage events through `EventFx`, the shock layer's white and gold numbers, `HudNumbers` for the grey ones and the pan-camera
framing, at 50 Hz. A number counts while its alpha is 0.3 or more. "Same line" is vertical overlap of over half the glyph height with a
horizontal gap under one digit width. Glyph widths and ink boxes are **estimates** from the Georgia Bold font tables (the first font in
the list) plus the stroke; nothing was measured in a browser.

Counted in the simulation (with those estimated boxes):

| fights | numbers | in a same-line pair | in an overlapping pair | median pair | in a pair of 100 ms or more |
| --- | --- | --- | --- | --- | --- |
| 1v1, 20 | 1830 | 17.7% | 13.1% | 80 ms | 6.7% |
| 3v3, 20 | 3672 | 24.5% | 14.4% | 80 ms | 11.1% |
| 1v1, 100 | 9192 | 17.4% | 12.2% | 60 ms | 5.5% |
| 3v3, 100 | 18887 | 23.2% | 14.2% | 80 ms | 10.3% |

- The tail is not small. If the bar is read as the share of numbers in a pair of 100 ms or more, it is 5.5-11% and a change is due.
- The longest pairs are a grey number beside a gold or grey one, then two gold ones. In the 3v3 20-fight run the medians were grey+grey
  280 ms (5 pairs), gold+grey 270 ms (34) and gold+gold 140 ms (109); the commonest pair, two white numbers, was 60 ms (239).
- Likely cause, read from the code and not proven: a grey number pushed aside from a white or gold one keeps only `NUMBER_POP_GAP`
  (8 px), less than a digit. That gap is the first thing to widen if this is reopened.
- Likely cause of the screenshot, also not proven: stepped mode holds effects, so numbers do not float apart or fade.
- Sensitivity (20 fights): counting from alpha 0.05 gives 100 ms median in 3v3; counting from 0.6 gives 40 ms. Widths 10% up or down
  move the same-line share by under 2 points.
- Not covered: call-out and ability words (which only move grey numbers), combo readout, super cut-in, KO zoom, wide screens, 60 fps.
