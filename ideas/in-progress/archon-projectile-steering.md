---
status: in-progress
added: 2026-11-12
---

# Steer projectiles in flight

Source of the idea: Archon II. Adepts can steer projectiles while flying. A slow homing or steerable bolt for one hero, controlled by the held aim direction; deterministic as it reads input each tick.

## Design and findings (2026-11-28, step 1: read-only study, no sim edits)

Findings from `src/core/sim/systems/projectile.ts` and `step.ts`:

- Bullets are linear: `spawnBulletId` sets `vx/vy = DIR8 * speed` once; `projectileSystem` only adds `vx/vy` to `x/y`. Steering is a new per-tick velocity update.
- `projectileSystem` already receives `cmds` (used to fire), so the owner's held `Cmd.up/down/left/right` is available with no new plumbing. System order is `input, swap, movement, ..., projectiles`, so the owner's Arcade `aim` slot (`ArcadeE.aim`, `castDir`) is already updated this tick; either source is deterministic.
- `s.owner[id]` is the caster, but the controlled character may have swapped (`controlledId`). Steer only while the owner is still the team's controlled character, else the bolt flies straight.
- `s.dir[id]` is read by `applyArcadeHit` for knockback; steering must update `dir` and `vx/vy` together.
- Turn limit: rotate at most one dir8 step every N ticks (integers, DIR8 tables, no trig). Speed constant; diagonals keep the existing +-speed per axis rule.
- Determinism: pure function of cmds and state, no RNG. Goldens change only if an ability opts in, so it is opt-in via an `AbilityDefB` field (e.g. `steerEveryTicks`), the pattern of `hoverStopPx`. Classic untouched.
- A held "back" must not reverse the bolt: clamp to 90 degrees around the spawn dir; steering ends on rock hit, parry reflect (team change) or hover stop.
- Risk: scripted AI (`scripted-ai/attack.ts`) predicts straight shots and ignores steering.

Slices (brainstorm/): `steer-bolt-data-field.md`, `steer-bolt-sim-system.md`, `steer-bolt-ai-and-art.md`.
