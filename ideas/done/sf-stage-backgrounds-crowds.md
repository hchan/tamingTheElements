---
status: done
added: 2026-11-12
priority: medium
---

Status: partly built: parallax stage backdrop and the reacting crowd shipped (src/game/fx/terrain-stage*.ts, 63ca7525e); open: stage foreground, fades, arms-up reaction art, hazards.

# Living stage backgrounds

Source of the idea: Street Fighter II / Marvel vs Capcom. SFII stages have crowds, animals and ambient motion. Parallax layers with a cheering crowd that reacts to supers and KOs; element-themed (volcano, storm sea, desert, sky temple).

## Progress (2026-11-12)

First slice done: parallax stage backdrop (far skyline, drifters, cheering crowd) per element above the arena wall, src/game/fx/terrain-stage*.ts, art by tools/assets/stage-gen/stagebg.py. Still open: crowd reacting to supers and KOs, stage-specific foreground, fades between stages.

Second slice (2026-11-13): the crowd reacts to hits (short hop), supers (longer) and KOs (long, biggest hop), cheering twice as fast while roused; reduced motion holds it still. View only (terrain-stage*.ts, wired in terrain-view.ts), reuses the existing crowd frames. Still open: stage-specific foreground, fades between stages, per-stage reaction art (arms-up frame).

## Follow-up (2026-11-16)

Add: more parallax layers, ambient props and per-element hazards across stages (see ../done/stage-selection-hazards.md; hazards that touch the sim need a SIM_VERSION bump). Size M to L. GPU-suitable: yes for layer art. Owner-gated: no.

Moved back to brainstorm 2026-11-28: no progress since 2026-11-27

Progress (2026-11-28, ideas hygiene): 9da6bd0b7 shipped the Arcade stage backdrop and crowds. Remains: more parallax layers, ambient props, per-element hazards.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Shipped: parallax backdrop, crowd reactions, per-element foreground tufts (terrain-stage*.ts) and hazards (stage-selection-hazards, done). The leftover art (more parallax layers, ambient props, arms-up reaction art) belongs to the tte-art-gpu-server session.

## Progress (2026-12-01, sf-stage-backgrounds-crowds)

Stage foreground slice built: per-element natural tufts (fire shards, water reeds, earth rocks and grass, air bent grass) along the Hud-top edge, layout in terrain-stage-layout.ts (foregroundTufts), drawn once by terrain-stage.ts, static under reduced motion. Still open: more parallax layers, ambient props, hazards, arms-up crowd art, fades; tufts are small (a taller or textured foreground needs art).

## Closed 2026-12-10

Shipped: parallax backdrop, crowd reactions to hits, supers and KOs, and the per-element foreground tufts (terrain-stage*.ts). Hazards are carried by [stage-selection-hazards](../done/stage-selection-hazards.md) (done). The leftover (more parallax layers, ambient props, arms-up crowd art, taller foreground) is art generation, which belongs to the tte-art-gpu-server session, not a coordinator idea.

## Outcome

Shipped in src/game/fx/terrain-stage*.ts. Tests: src/game/fx/terrain-stage.test.ts, src/game/fx/terrain-stage-layout.test.ts (foregroundTufts), src/game/fx/terrain-stage-frames.test.ts.
