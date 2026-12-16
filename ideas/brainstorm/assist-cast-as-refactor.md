---
status: idea
priority: high
added: 2026-12-15
sim: yes
size: S
---

# assist-cast-as-refactor

Goal: hash-neutral refactor (slice S5 of mvc-variable-assist). Add `castSelfAs(world, sink, team, caster, slot, tick)` in src/core/sim/systems/abilities.ts and `castMeleeAs` in melee.ts, same argument order as `fire` (projectile.ts), keeping the `caster < 0` guard. `castSelf` and `castMelee` become one-line wrappers passing `controlledId(world, team)`; keep guard order literal, no behaviour change. In arcade/tag.ts call `castSelfAs(..., to, 0, g)` and `castMeleeAs(..., to, 0, g)`; optionally extract `freeCastAs` (save cooldown, cast, restore) for S8.

Files: src/core/sim/systems/abilities.ts, src/core/sim/systems/melee.ts, src/core/sim/systems/arcade/tag.ts, src/core/sim/systems/arcade/cast-as.test.ts (new)

Test: new cast-as.test.ts fails without the change (2v2 [pax, curomo], benched Curomo id 1: castMeleeAs creates one Ice Shock melee owned by 1, cooldown on 1 only, +METER_CAST; [curomo, pax] castSelfAs Adrenaline on id 1 only); wrapper equals `*As(controlledId)` hash and events for every hero, both slots, Arcade and Classic; tag.test.ts passes unchanged; `git diff --exit-code tests/fixtures`.

Acceptance: SIM_VERSION unchanged (165), all 15 goldens, classic-hash-pins and arcade-moves-coverage pass; commit says "hash-neutral refactor"; gate:commit green in the worktree; determinism-reviewer pass. Takes the single sim slot.

Left alone (S8/S9): stun.ts guardHeld reads the caller's command; buffer.ts onArcadeCast uses the caller's buffered press; melee.ts applyHit credits the caller; projectile.ts steers only the controlled hero's shots; two assistRowFor functions.
