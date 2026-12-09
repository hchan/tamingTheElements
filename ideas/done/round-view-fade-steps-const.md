# round-view-fade-steps-const

status: done
sim: no
size: S
added: 2026-12-08

In src/game/hud/round-view.ts the fade-strength rounding step 50 (redraw step count, not the 50 Hz tick rate) is repeated in drawHalo, the band key and the card key. Name it `FADE_STEPS` next to `FADE_IN_TICKS`/`FADE_OUT_TICKS` and use it at all four sites; behaviour and redraw keys stay identical.
