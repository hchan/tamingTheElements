---
status: done
added: 2026-11-27
---

# Element gems: design note (G0)

Settles the open questions of [element-gems-powerups](../brainstorm/element-gems-powerups.md). Owner pre-approved design and balance (2026-11-27), so these are decisions, not proposals. Builders G1 to G5 follow this note and do not re-decide. Numbers marked "estimate" are first values to tune with `balance:compare`; they are not measurements.

## Decisions

1. **Scope and flag.** Arcade ruleset only. Everything sits behind a data flag `GEMS_ON` (default false) so the system can land dark; with it false, goldens change only by the version bump.
2. **Count and respawn.** 3 gems per round, one-off: taken gems do not respawn within the round. A new set of 3 is placed at the start of every round.
3. **Duration.** A power-up lasts 600 ticks (12 s at 50 Hz), not the rest of the round. Picking a second gem while one is active is allowed only if it grants a different kind (see no-repeat); it replaces the active one and restarts the timer.
4. **Who can pick up.** Only a fighter whose element matches the stage element, on pickup overlap. Off-element fighters ignore gems entirely: no deny by touching, no collision, no pushing. A gem is a pickup, not an obstacle.
5. **Which gem element.** The gems on a stage are of the stage's element. Void stages (if any) have no gems in v1.
6. **Randomness.** Each pickup grants a random power-up of the 3 for that element, drawn from the dedicated gem sfc32 stream. A hero never gets the same kind twice in a match: a per-team "used kinds" bitmask excludes used kinds; once all 3 are used, further gems grant nothing (the gem is still consumed, with a "fizzle" cue). A match is longer than 3 gems per round in practice, so this is the intended cap.
7. **Placement.** At round start from a dedicated sfc32 stream (separate from combat streams so adding gems does not shift other randomness). Two gems are drawn on one half and mirrored to the other half; the third is placed on the centre line, so both sides get equal access. Constraints (estimate, tune in G1 and screenshots): at least 160 px from each spawn point, at least 96 px from a hazard patch or other gem, inside the walkable floor and on ground, not in a pit or on a platform edge. If a draw violates a rule, redraw up to 8 times, then fall back to a fixed mirrored slot table in the data file. Positions are integers.
8. **200% size cap and counter.** The fire "grow" is a timed buff (600 ticks) with a clear visual (scale and glow ring, steady under reduced motion). Size scales hurtbox and hitbox by a permille factor `scalePm` (2000 for 200%), but effective scale is capped at 1500 pm for the hurtbox (estimate) while damage and strength scale to the full multiplier, so the counter is real: bigger is easier to hit but hits harder. Movement speed is unchanged.
9. **Readability.** Gem glow coloured and shaped by element (not colour alone), pickup burst cue, an HUD icon with a draining timer for the active power-up, an announcer line for screen readers, an audio cue, reduced-motion steady glow. Procedural Graphics only: no new art generation.

## Power-up lists (3 per element)

All effects are integer permille or sign-step steering, no trigonometry, so they stay deterministic.

| Element | 1 | 2 | 3 |
|---|---|---|---|
| Fire | Homing shot: fire projectile steers toward the foe by integer sign-step each tick | Double missile: projectile hit size and damage x2 (2000 pm) | Giant: 200% size and strength (hitbox scale pm, capped per decision 8) |
| Water | Splitting shards: ice projectile splits into 3 shards on hit or at max range | Tidal slow: hits apply a stronger slow for the buff duration | Bubble guard: absorbs one hit (shield of one hit, pops with a cue) |
| Earth | Rolling boulder: projectile passes through the foe and keeps rolling (pierces once) | Stone skin: damage taken reduced by 30 percent (estimate) | Quake step: landing or dash creates a short ground shockwave that staggers |
| Air | Pulling gust: projectile pulls the foe a short distance toward the caster | Tailwind: movement speed +25 percent (estimate) | Slipstream: cooldowns recover 50 percent faster (estimate) |

Void list: out of scope until void stages are designed.

## Sim notes for the builders

- State: GEM block after HAZARD (3 entries: x, y, taken); per-team slot (kind, until-tick) plus used-kinds bitmask; event `GemTaken`. Snapshot and version bump (`SIM_VERSION`); goldens and baselines re-recorded with a stated reason.
- One sim-changing agent at a time: G1 (gem table, placement, pickup), G2 (fire and water effects), G3 (earth and air effects), then G4 (view) and G5 (AI, Guide text, flip `GEMS_ON`).
- AI (G5): walk to a gem only when matching element, no active threat in reach, and not behind the foe.

## Acceptance for the design

- Every open question in the idea file has an answer above.
- A builder can write G1 tests from it: determinism and mirror of placement, spawn clearance, only matching element picks, no repeat, snapshot round-trip.

Status: design note merged (gems-g0); no GEMS_ON or gem sim code in src yet, G1-G5 not started (triaged 2026-11-27)

## Remaining (2026-11-27)
Goal: build G1-G5 (not started, no GEMS_ON in src).
Next step: G1 (gem table, placement, pickup) as one sim builder, then G2, G3 sequentially, then G4 view and G5 AI/Guide.
Files: src/core data, sim, snapshot, view, AI. Size L. Sim-blocked: yes (single sim claim, SIM_VERSION bump, goldens). Shared files: src/core/version.ts, src/core/index.ts.

Shipped (2026-11-28): full design at docs/design/element-gems.md; slices G1-G5 filed as ideas/brainstorm/element-gems-g1..g5.md (sim-blocked except G4). No src changes.
