---
status: idea
added: 2026-11-30
sim: no
size: S
---

# Last-10-seconds timer cue (split from archon-apocalypse)

When `RenderArcade.timer` is at or under 500 ticks in a normal or sudden round, show a one-line "FINAL SECONDS" cue by the timer, pulse it (off under reduced motion), and add "Super ready" to the screen-reader line when the team meter is at 1 bar or more. No new sim state and no player-facing Apocalypse word. Files: `src/game/hud/round-view.ts` (`timerStyle`, `drawTimerAndPips`), `src/game/hud/round-announcer.ts`, new `src/game/hud/round-view-final-seconds.test.ts`. Tests: `timerStyle` at 501, 500, 0 ticks and with `sudden`. Acceptance: `gate:fast`, real-game screenshot at 9 s.
