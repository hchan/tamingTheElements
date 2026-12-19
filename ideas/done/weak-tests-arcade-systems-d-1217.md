---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---
# Weak tests: arcade systems slice d (files 31-44)

Pinned exact values (measured twice, stable) replacing `toBeGreaterThan(0)` in src/core/sim/systems/arcade: terrain-blast, terrain-earth-air, terrain-rounds, terrain-weather, trap-chime, trap-lava, trap-maw, trap-moth, trap-tusks, trap-urchin, trap, walk.
Each file was shown to fail under one real reverted production mutation: walk (turn pm -> accel pm), terrain-blast and terrain-earth-air (event kind swap in terrain.ts), terrain-weather (patch count field off by one in terrain-layout.ts), terrain-rounds (stage offset), trap-chime/tusks/lava/maw/urchin (life ticks +1 in trap.ts), trap-moth (TRAP_LIFE_TICKS data 200 -> 201), trap (arm ticks +1).
Left alone: terrain-data-layout and weather-charge (`length > 0` is a loop guard; the property test's `> 0` is a legitimate range); terrain-weather line 33 and terrain-rounds line 28 are loop conditions.
Note: terrain-weather's first mutation attempts (count span, generation counter, patch copy) survived; only the patch count field was killed.
