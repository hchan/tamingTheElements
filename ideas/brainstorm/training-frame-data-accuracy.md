---
status: idea
added: 2026-11-29
---

# training frame data accuracy

sim: yes (cast-phase trace in src/core; changes the sim, so a separate sim brief) | size: medium | blocked-by: night NOT PUSHED rule (no sim change until pushed)

The Training readout (src/game/app/training-frame-data.ts) estimates startup = delayAfterAttackTicks, active = durationTicks (min 1), recovery = cooldown minus those. Melee wind-up, projectile travel and per-character cast animations are not in the ability data, so Startup is 0 for most moves. A real readout needs a sim-side or view-side cast-phase trace (src/core, so a separate sim brief). Also: the panel shows frame data only for team 0 action-bar slots (abilities, not Dash/Guard).
