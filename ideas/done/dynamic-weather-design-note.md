---
status: done
added: 2026-11-27
---

# Dynamic weather during a match: design note (brief D0)

Settles the open questions of [dynamic-weather-during-match](../brainstorm/dynamic-weather-during-match.md). Owner pre-approved design and balance; these are decisions, not proposals. Build briefs D1 to D5 follow this note.

## Vocabulary

- **Cast weather**: the player ability weather (Sun, Rain, Sandstorm, Gale, Eclipse) from `src/core/sim/systems/arcade/weather.ts`. Sim state, hashed, gameplay-relevant.
- **Ambient weather** (new): a stage-driven sky layer that changes over the match. Phase 1 is view-only; phase 2 is sim state.

## Decisions

1. **Cast weather wins over ambient weather, always.** While a cast is active, the ambient layer fades to blend 0 (never paused mid-schedule: its clock keeps running, so it resumes at the right place) and the cast's own sky tint and particles show. When the cast ends, ambient fades back in. Reason: casts are player intent and carry gameplay readability (badge, rules); ambient is mood. Two overlapping particle sets would be unreadable and cost frames.
2. **Ambient never has gameplay effect in phase 1.** In phase 2 (D4) ambient effects use a separate `AMBIENT_EFFECTS` table with small values and are fully replaced (not stacked) by a cast effect while the cast is active. The unread `WEATHER_EFFECTS` rows stay owned by [weather-secondary-effects](weather-secondary-effects.md).
3. **States per stage** (each stage also has a calm "clear" state, used first and between events):
   - Fire: clear, heat haze, ash fall.
   - Water: clear, rain, storm (rain plus lightning), fog.
   - Earth: clear, dust, sandstorm.
   - Air: clear, wind, lightning (dry, no rain).
   Snow is dropped (no element or stage owns it; revisit only with a new stage).
4. **Transition length**: 3 s (150 ticks) crossfade, linear blend 0..1000 in integers. Never an instant swap. Lightning is a short event inside the state, not a state change.
5. **Schedule rule**: a state lasts 20 to 40 s (1000 to 2000 ticks) and the next state is drawn by a seeded stream. First event no earlier than 15 s so openings stay readable. Never the same non-clear state twice in a row; at most 2 non-clear states between clears.
6. **Phase 1 determinism**: the pure function `(stage, matchSeed, gameTick) -> {state, blend}` walks the schedule from tick 0 using a small integer hash/sfc32 stream seeded from the match seed and a fixed salt. It is stateless per call so replays, rewind and spectators look identical. It lives in `src/game` (render side), reads the tick and never touches sim state. Presentation-only randomness (particle jitter) may use Math in `src/game`; the schedule may not.
7. **Phase 2 determinism**: D3 moves the same schedule into `src/core` as ints appended after the HAZARD block (ambient kind, ambientUntil, ambientGen), seeded sfc32 stream, no Math.random or Date, SIM_VERSION bump, golden and balance re-record with the stated reason, Arcade only so Classic hashes do not move. The view then reads the sim value and the phase 1 formula is deleted.
8. **Reduced motion**: ambient freezes at the current state with no crossfade animation and no particles (matches weather-particle-art behaviour); a static tint may stay. **Photosensitivity**: lightning flashes go through `flash-gate.ts`, are capped in rate, and are off under reduced motion.
9. **Disclosure**: an ambient badge distinct from the cast badge (D5), an announcer line on change, and a Help/Guide entry without the words Classic, Arcade, ruleset or Capture.
10. **Stage selection**: ambient follows the arena's element. A "no ambient" option is not offered; clear is a normal state.

## Overlap with weather-particle-art (in-progress)

[weather-particle-art](../brainstorm/weather-particle-art.md) owns the static per-cast particle art and its listed open items (filters on haze, freezing emitters while paused, painted fx sheets, pan-camera tuning). This idea builds on it and must not start editing those files while that work is open; check it first (D1 dependency).

| Owner | Files |
|---|---|
| weather-particle-art | `src/game/fx/weather-particles.ts` (existing four presets), `weather-particles.test.ts`, `weather-fx.ts`, `weather-view.ts` (cast sky tint and particle mount) |
| dynamic-weather (D1, D2) | new `src/game/fx/ambient-weather.ts`, new `ambient-weather-view.ts`, new `ambient-overlays.ts`, plus tests; additive preset entries in `weather-particles.ts` and a crossfade hook in `weather-particles-view.ts` |
| Shared, coordinate | `weather-particles.ts`, `weather-particles-view.ts` (one agent at a time; weather-particle-art first) |
| dynamic-weather (D3, D4, sim) | `src/core` ambient system and data, SIM_VERSION; `weather-secondary-effects` owns `WEATHER_EFFECTS` rows |

Rule: ambient presets reuse the cast textures and presets by reference where a look matches (rain, dust, wind) so art stays in one place.

## Size and order

D1 (scheduler and crossfade, view), D2 (new overlays), D5 (HUD, Help) are no-sim. D3 and D4 are sim work, one sim agent at a time, after the weather-secondary-effects decision. Real-game screenshots per stage are required for visual work.

## Shipped

2026-11-28: design note accepted as written (decisions 1 to 10 stand). D1 part 1, the pure schedule `src/game/fx/ambient-weather.ts`, already follows decisions 4 to 6. The sim gate it named is cleared: [weather-secondary-effects](weather-secondary-effects.md) is done (SIM_VERSION 123), so D3 and D4 may be briefed, one sim agent at a time, with the single sim claim. Remaining build briefs: D1 crossfade view, D2 overlays, D5 HUD and Help (no sim), then D3, D4 (sim).
