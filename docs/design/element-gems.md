# Element gems and power-ups (design, G0)

Status: design settled 2026-11-28 (owner pre-approved design and balance); built and live (G1 to G5 done, `GEMS_ON = true` in `src/core/data/gems.ts`, Arcade only). Source note: `ideas/done/element-gems-design.md`; the original owner idea is `ideas/done/element-gems-powerups.md`. The sections below stay as the design record. Numbers marked "estimate" are first values to tune with `balance:compare`; they are not measurements.

Arcade ruleset only, behind a data flag `GEMS_ON` (default false when designed; live since SIM_VERSION 151). With the flag false, goldens change only by the `SIM_VERSION` bump. Player-facing words: never "Arcade", "ruleset" or "Capture".

## Rules

| Topic | Decision |
|---|---|
| Count | 3 gems per round; taken gems do not respawn in the round; a fresh set of 3 each round |
| Who picks up | Only a fighter whose element equals the stage element, on overlap. Others ignore gems: no deny, no collision, no push |
| Gem element | The stage element. Void stages: no gems in v1 |
| Grant | Random power-up of that element's 3, from a dedicated gem sfc32 stream |
| No repeat | Per-team used-kinds bitmask. After all 3 are used, a gem is consumed and fizzles (cue, no effect) |
| Duration | 600 ticks (12 s). A second pickup replaces the active one and restarts the timer (it can only be a different kind, by no-repeat) |
| Placement | Dedicated sfc32 stream (separate from combat streams). Two gems drawn on one half and mirrored; the third on the centre line. Integer positions |
| Placement limits (estimate) | >= 160 px from each spawn, >= 96 px from a hazard patch or other gem, on walkable ground (not pit or platform edge). Redraw up to 8 times, then use the fixed mirrored slot table in the data file |
| Size cap | Giant scales damage and strength by `scalePm` 1700, hurtbox by at most 1500 pm (estimate); speed unchanged. Bigger is easier to hit, hits harder |

## Power-ups

All effects are integer permille or sign-step steering; no trigonometry.

| Element | 1 | 2 | 3 |
|---|---|---|---|
| Fire | Homing shot (sign-step steering toward foe each tick) | Double missile (hit size and damage 1700 pm) | Giant (see size cap) |
| Water | Splitting shards (3 shards on hit or at max range) | Tidal slow (stronger slow on hit) | Bubble guard (absorbs one hit) |
| Earth | Rolling boulder (pierces the foe once) | Stone skin (damage taken -20 %, GEM_SKIN_PM 800) | Quake step (landing or dash shockwave staggers) |
| Air | Pulling gust (pulls foe toward caster) | Tailwind (+15 % move speed, GEM_TAILWIND_PM 1150) | Slipstream (cooldowns recover 50 % faster, estimate) |

## Readability (view, G4)

Procedural Graphics only, no new art generation. Gem glow differs by shape per element (not colour alone); pickup burst; HUD icon with draining timer for the active power-up; announcer line for screen readers; audio cue; fizzle cue; steady glow under reduced motion; Giant has a scale and glow ring that stays steady under reduced motion.

## Sim layout (G1)

- State: GEM block after HAZARD, 3 entries (x, y, taken). Per-team slots: active kind, until-tick, used-kinds mask. Event `GemTaken`. Snapshot round-trip and `SIM_VERSION` bump; goldens and baselines re-recorded with a stated reason.
- Hashing: the gem block is hashed only when `rulesetArcade` and `GEMS_ON` are on, so Classic hashes are unchanged.

## Test plan (what G1 must pin)

1. Placement is deterministic for a seed (no float, no banned Math).
2. Mirror: the two drawn gems mirror across the centre line; the third is on it.
3. Spawn clearance and hazard/gem spacing hold for many seeds; the fallback slot table is used after 8 failed redraws.
4. Only a matching-element fighter picks up; off-element on overlap does nothing and the gem stays.
5. No repeat of a kind per team across a match; the fourth gem fizzles.
6. Replacing an active power-up restarts the 600-tick timer; expiry clears the effect.
7. Snapshot round-trip with gems taken and a power-up active.
8. With `GEMS_ON` false, nothing spawns and the only golden change is the version bump.

## AI (G5)

Walk to a gem only when it matches the element, no active threat is in reach, and the gem is not behind the foe.

## Slices

One sim-changing agent at a time (single sim claim): G1 gem table, placement, pickup; G2 fire and water effects; G3 earth and air effects; G4 view; G5 AI, Guide text, flip `GEMS_ON`. Ideas: `element-gems-g1` to `element-gems-g5` in `ideas/brainstorm/`.
