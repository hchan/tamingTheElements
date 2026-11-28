---
status: done
added: 2026-11-27
---

# Blasts that hit a rock obstacle need a visible cue

From qa-r123 feel notes. A naive attack-only bot dealt no damage because its first shots hit a rock obstacle and stunned the player. Obstacle collisions on blasts give no clear cue, so the stun looks like it came from nowhere.

Idea: a short rock-impact flash or puff on the blast at the obstacle, plus a readable stun label, so the cause is visible. Check first whether the stun itself is intended (a sim question); the cue is presentation only. Verify with a real-game clip.

## What shipped

Already present: the terrain view draws an 8-ray spark where a rock stops a shot (`projectileBlocked` -> `blocked()` in src/game/fx/terrain-view.ts, `paintSparks` in terrain-particle-paint.ts) and announces "Rock blocks the shot." (BLOCKED_LINE in terrain-fx.ts). The sim emits no stun on a rock hit (the shot is simply removed, terrain.ts `shotBlocked`), so the bot stun in qa-r123 came from something else; no stun label is warranted for rocks.
