---
status: done
added: 2026-11-29
size: S
---

# "Press to join in (J)" prompt overlaps the round timer

Finding (follow-up of done/qa-r110-intro-banner-screenshot): the join-in prompt sits at top:8px, centred, and overlaps the round timer band in the HUD.
Next step: move it below the timer band in src/game/app/join-in-screen.ts (about line 77); add a dom assertion in join-in-screen.dom.test.ts that the prompt's top is at or below the timer band; confirm with a real-game screenshot. Size S. Sim-blocked: no.

Done: prompt top is now JOIN_IN_TOP_PCT (14 percent, below the timer, pips and WINS captions); dom test asserts it; screenshot checked at 1280x720.
