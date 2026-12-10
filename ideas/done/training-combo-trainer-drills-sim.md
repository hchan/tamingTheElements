---
status: done
priority: medium
added: 2026-12-10
---

# training-combo-trainer-drills-sim

WP twin of [training-combo-trainer-drills](../brainstorm/training-combo-trainer-drills.md): the sim-side dummy option. New sim flag `xTrainingHitStun` (src/core/flags.ts, named to sort last so no flag bit moves): a plain hit on a team-1 victim (the practice dummy) skips the stun-immune window in `applyArcadeHit` via `forcedHitStun` (src/core/sim/systems/arcade/stun.ts). Default off and never set outside Training, so hashes, goldens and balance are unchanged and SIM_VERSION is not bumped (a flag that is off adds nothing to any hash or replay header). The "Standing 5-hit" drill sets it through `session.setForceHitStun` (src/game/app/training-setup.ts), which restarts the match because a flag is fixed at match start. Test: src/core/sim/systems/arcade/stun-training-hit-stun.test.ts. Forced guard stays a dummy-agent mode (no sim change needed).
