---
status: idea
added: 2026-11-12
---

# Invisible or half-seen hero

Source of the idea: Archon II. Wraiths are mostly invisible and visible when they attack or reload. A stealth hero that shimmers; tells for the opponent and for the AI (it should not see through it either).

## Progress (2026-11-29, read-only gap audit; no code changed)

The idea's pieces against current code. "Sim" = needs a src/core change (SIM_VERSION, goldens); "view" = presentation only.

| Piece | State | Evidence | Kind |
|---|---|---|---|
| A stealth-capable hero | partial | Echo has `fade` (3 s, 10 s cooldown, "attacks go through you", `src/core/data/abilities-b.ts:133`); Sindarosa has `translucent-flame` (1.5 s, line 106); Echo's super adds 60 translucent ticks (`src/core/data/arcade-supers.ts:89`). Both map to `StatusId.translucent` (`src/core/sim/systems/status.ts:36-37`, flag `EntityFlag.translucent`, `src/core/sim/state.ts:19`) | exists |
| Hidden while idle, visible on attack or reload | missing | Translucent is a timed buff with a cooldown; no rule ends it on a cast or ties it to reload. Grep finds no cast-reveal code; the translucent flag only makes hits and supers pass through (`melee.ts:137`, `debuffs.ts:53`, `super.ts:130`) | sim |
| Shimmer on the sprite | partial | One fixed alpha 0.5 while translucent (`src/game/views/character-view.ts:178`); a broken dashed "VEIL" outline in the status ring (`src/game/fx/status-fx-view.ts:235`); HUD chip "FADE" (`src/game/hud/status-icons.ts:104`). No pulse, no distortion, no stronger fade at rest, no flash-in on attack | view |
| Tell for the opponent | partial | The 0.5 alpha and veil ring are the only tell; `placeAura`/`placeFoeCue`/`placeShadow` take the translucent flag (`character-view.ts:182-184`) so the foe cue and shadow already adapt. No reveal flash, no sound cue on fade start or end | view |
| AI must not see through it | missing (not needed today) | `ObservationView.opponent` is the full `FighterView` of the foe (`src/core/agents/observation.ts:50`) with no visibility mask. Today that is fine because translucent is not concealment, only intangibility; it matters only if a real "unseen" state is added. `docs/NETCODE.md:48` says hidden information does not exist (lockstep: both peers sim everything), so a stealth state is a render rule plus an AI-observation rule, never hidden data | sim (observation is in src/core) |

Summary: the invulnerable-ghost half exists; the Archon II half (concealment with reveal on action) does not. Everything that changes who can be hit or seen by the AI is sim; the shimmer and tells are view-only.

### Follow-up slices

1. **wraith-shimmer-view** (sim no, READY BRIEF). Goal: make a translucent hero read as a shimmering wraith instead of a flat 50% fade, with a clear tell when it ends. Files: `src/game/views/character-view.ts` (alpha pulse and a 1-2 tick brighten when the flag drops), `src/game/fx/status-fx-view.ts` (veil ring tuning), a new small pure helper `src/game/views/shimmer.ts` plus `shimmer.test.ts`. Tests: unit test of the pure alpha function (bounded 0.3-0.6, deterministic in tick-driven time, no `Math.random`, no wall-clock; a flag drop returns a one-shot flash value); extend `tests/e2e` only via an existing status-fx spec screenshot if present. Acceptance: `gate:fast` green; real-game headless screenshot of Echo faded and unfaded for the report; reduced-motion setting disables the pulse (alpha stays 0.5); no src/core edit.
2. **wraith-fade-sound-view** (sim no, READY BRIEF). Goal: audio tell for fade start and fade end so the foe notices without watching alpha. Files: `src/game/audio/cast-sounds.ts` and `src/game/audio/arcade-cues.ts` (synth cue, no asset files), fed from `src/game/scenes/arena-feeds.ts` on the status add and remove edge of `StatusId.translucent`. Tests: unit test beside `cast-sounds` using the existing throttle pattern (first sight silent, one cue per edge, muted silences). Acceptance: `gate:fast` green; no src/core edit; muted and hidden-tab silence it.
3. **wraith-reveal-on-action** (sim YES, HOLD until the sim hold lifts; single sim slot). Goal: translucent ends or flickers visible for N ticks when the holder casts or attacks, and the scripted AI treats an unrevealed translucent foe as not targetable (observation mask in `src/core/agents/observation.ts`). Needs `SIM_VERSION` bump, goldens and baseline re-record with a stated reason, an `ability-probe.ts` check, and an Echo `fade` balance pass (a free reveal rule changes its value). Not a brief until slice 1 shows whether the view-only shimmer is enough; decide then.
