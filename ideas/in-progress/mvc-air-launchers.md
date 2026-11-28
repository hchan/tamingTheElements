---
status: in-progress
added: 2026-11-12
sim: yes (launcher move data, SIM_VERSION bump; goldens/balance) | size: medium | blocked-by: none (juggle limit and combo cap shipped)
---

# Launchers and air combos

Source of the idea: Marvel vs Capcom 2. Top-down arena has no air, but a launch state (target helpless for a short time, juggle with reduced damage) gives MvC-style combos. Hitstun scaling exists; add juggle decay and a launcher move per hero.

Status: partly built: juggle limit and combo cap shipped (af537f0d2, src/core/data/arcade.ts); per-hero launcher move not built (see Findings).

## Findings (2026-11-28, scoping pass, no src change)

- Shipped: juggle limit (`JUGGLE_LIMIT` 3, `JUGGLE_STUN_STEP` 4, `MIN_HIT_STUN_TICKS` 6) and stun caps (`COMBO_STUN_CAP_TICKS` 72, `SUPER_COMBO_STUN_CAP_TICKS` 80) in `src/core/data/arcade.ts`, applied in `applyArcadeHit` (`src/core/sim/systems/arcade/hit.ts`); documented in FUN-DESIGN 2.3. SIM_VERSION is 122.
- Not built: no launcher move, launch state or per-hero launcher data. `git grep -i launch src` finds nothing. The only "airborne" notion is derived in `arcade/hazard.ts` (dashing or nonzero knockback) and affects gusts only.
- Hooks a launcher would use: per-ability `HIT_STUN_OVERRIDE` and `HIT_STRENGTH_OVERRIDE` (data), knockback Q4 in `arcade/knockback.ts`, per-entity `ArcadeE` slots (`state.ts`, `ARCADE_E = 16`; a new `launchUntil` slot needs a free index and a layout/golden check).
- Design gap: stun is deliberately a rare skill since SIM_VERSION 117 (only Tornado, Ice Blast, Wyrm Coil keep a real stun), so a launch state must be a bounded exception counted in the 80-tick combo cap, or it undoes that nerf. "Reduced damage while launched" can reuse `comboScalePm`, so damage decay already exists; the missing piece is the helpless window plus an air-hit follow-up.
- Impact of the real work: src/core (data, hit path, state slot), SIM_VERSION bump, all Arcade goldens, arcade baselines and balance re-recorded, property checks (`sim-property-checks.ts` combo bound) and scripted AI. Sim claim and risk row.

### Follow-ups (max 2)

1. Opus planner: launch state design for Arcade (files: `data/arcade.ts`, `arcade/hit.ts`, `state.ts`, `sim-property-checks.ts`, scripted AI; risks: stun-nerf regression, combo cap, golden and baseline re-record; start with one launcher on one hero, data only).
2. After it, an S slice: renderer cue for a launched victim (view slot exposing the state).
