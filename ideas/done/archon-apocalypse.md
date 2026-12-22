---
status: done
priority: medium
added: 2026-11-12
---

# Apocalypse sudden death

Source of the idea: Archon II. A late-game all-in: pour all magic into a one-shot sudden-death battle. In the arena: last-10-seconds mode where the meter converts to a screen-clearing attack. Fun comeback tool; needs balance work.

## Progress

Audit 2026-11-29 (read-only, `archon-apocalypse`; no code changed). The Apocalypse itself (meter converted to a screen-clearing attack in the last seconds) does not exist. Its two ingredients do: a sudden-death round and a 3-bar hyper meter.

| Piece | State | Evidence | Kind |
|---|---|---|---|
| Sudden-death round (draw leaves both teams on `ROUNDS_TO_WIN`: one extra round at 10% life, 30 s) | exists | `src/core/data/arcade.ts:243-248`, `src/core/sim/systems/arcade/round.ts:109-125,211`, `ArcadeW.sudden` `src/core/sim/state.ts:102`, `docs/FUN-DESIGN.md:71` | sim (shipped) |
| Sudden flag in the view and banner, timer word, audio cue | exists | `src/core/sim/view.ts:78,381`, `src/game/hud/round-view.ts:294-296` (`timerStyle(left, ar.sudden)`), `src/game/audio/arcade-cues.ts:77`, `arcade-audio.ts:126,179` | presentation (shipped) |
| Hyper meter, 0..3 bars, per team | exists | `src/core/data/arcade.ts:168-176`, HUD `src/game/hud/action-bar.ts:243-380` | sim + presentation (shipped) |
| Super (costs a bar, freezes the game 16 ticks) | exists, single-target hit, not screen-clearing | `src/core/data/arcade.ts:193-203` | sim (shipped) |
| Last-N-seconds low-time warning colour | partial (colour/size only, no "last 10 s" banner, no meter prompt) | `src/game/hud/round-view.ts:294` `timerStyle` | presentation |
| Spend-all-meter "Apocalypse" action (cost rule, hit rule, damage, who it hits, once per round) | missing | no grep hit for apocalypse in `src/` | sim (new command or super variant, SIM_VERSION bump, flag, goldens) |
| Cinematic / full-screen FX / audio for it | missing | none | presentation, but depends on the sim event |
| Archon board hook (Apocalypse as a board spell) | missing, out of the first board slice | `docs/FUN-DESIGN.md:1752` | sim + board layer, blocked by `archon-board-layer` and `archon-magic-resource` |

Gap summary: the whole new behaviour is sim work (a command, meter drain, damage and an event), so it is held while the sim hold is on. One presentation-only slice can land now and also serves the later sim slice.

Slices:

- DONE slice (live since SIM_VERSION 155, `APOCALYPSE_ENABLED = true`, [apocalypse-golive-flip](../done/apocalypse-golive-flip.md), [apocalypse-core-sim](../done/apocalypse-core-sim.md)): Apocalypse core. Behind a new flag (`withApocalypse`, default off), when the round timer is at or under APOCALYPSE_WINDOW_TICKS (about 500) and the team meter is full, a command spends the whole meter and damages every enemy on screen for a share of max life (a draw-breaker, not an instant kill), once per team per round; emits an `apocalypse` event. Tests: sim unit tests flag on and off, determinism property test, goldens untouched with the flag off. Needs a design decision on damage (balance), so Opus plans first.
- DONE slice (merged; `FINAL_SECONDS_CUE`, `timerPulse`, `finalSecondsLine` in `src/game/hud/round-announcer.ts`, test `src/game/hud/round-final-seconds.test.ts`): last-10-seconds presentation, built only on existing view fields. Goal: when `RenderArcade.timer` is at or under 10 s (500 ticks) in a normal or sudden round, show a one-line "FINAL SECONDS" cue next to the timer, pulse the timer, and when the player's team meter is at or over 1 bar add "Super ready" to the existing screen-reader line. No new sim state, no new events, no player-facing "Apocalypse" word until the sim slice ships. Files: `src/game/hud/round-view.ts` (the `timerStyle` helper and `drawTimerAndPips`), the helper's existing test or a new `src/game/hud/round-view-final-seconds.test.ts`, `src/game/hud/round-announcer.ts` for the screen-reader line. Tests: pure `timerStyle` unit cases at 501, 500 and 0 ticks and with `sudden`; reduced-motion pref disables the pulse. Acceptance: `pnpm gate:fast` green, no change in any golden or baseline, a real-game screenshot of the timer at 9 s (play-local skill).
- DONE slice (design note shipped in `docs/FUN-DESIGN.md` line 79 onward, window, cost, damage share): design note. Add an "Apocalypse" subsection to `docs/FUN-DESIGN.md` beside the sudden-death text (line 71) fixing the open numbers (window, cost, damage share, whether it can KO, AI use) so the sim slice has a spec. Files: `docs/FUN-DESIGN.md`. Acceptance: docs tests green (`tests/repo`).

## Findings (2026-11-30)

Merged work was the audit and FUN-DESIGN design note; remaining slices split into apocalypse-final-seconds-cue and apocalypse-core-sim.

## Outcome

Done 2026-12-20. The Apocalypse is live (SIM_VERSION 155, flag `APOCALYPSE_ENABLED` true), with its FUN-DESIGN spec, final-seconds cue and view. Test: `src/core/sim/systems/arcade/apocalypse.test.ts`. The optional Super-hold input stays dark (`APOCALYPSE_HOLD_ENABLED`, [apocalypse-super-hold-dark](../done/apocalypse-super-hold-dark.md), test `src/core/sim/systems/arcade/apocalypse-hold.test.ts`) and is tracked in docs/design/dark-flags.md.
