---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---
# The Help weather previews still show their weather with Reduce motion on

Audit of everything that moves outside the fighters' own moves, for the Reduce motion choice (saved setting over the operating
system one, live, and never hiding information).

One gap: the Help weather previews are CSS loops whose streaks start just outside the box. With the loop stopped, sandstorm was
a plain band, gale showed 5 px stubs and rain sat clipped on the top edge. They now rest spread inside the box.

Read and found fine: camera shake, punch, pan and zoom; hit flashes, sparks, pops and damage numbers; Super cut-ins and banners;
K.O. and victory stills; combo pops; stage particles, weather and backdrop motes; hazard telegraphs and timers; gems, tags,
assist call-outs, void stage; action bar and HUD; scene wipes, VS card and match-end montage; story pages; World Tour map and
splash (the stage card carries the same facts); portal and menu showcase; smooth scrolling; CSS loops and reveals (every base
state is visible with the animation off). A fight offers no Settings, so only the operating system can flip it mid-fight.

## Files

- `src/ui/styles/guide.css`
- `tests/repo/guide-preview-still-css.test.ts`

## Outcome

`tests/repo/guide-preview-still-css.test.ts` failed on the old stylesheet (rain, sandstorm, gale) and passes now. Not seen in a
browser: a screenshot of Help weather cards with Reduce motion on is still owed.
