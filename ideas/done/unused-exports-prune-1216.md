---
status: done
added: 2026-12-16
sim: no
priority: low
---
# Prune unused exports in game and ui

Scan (`.scratch/unused-exports-prune-1216/scan.sh`, `git grep -w` over src, tests, tools, docs, ideas, e2e) for exports in src/game and src/ui
with no reference outside their own file (ALLOWED files and index.ts skipped). 10 clearly dead exports lost the `export` keyword (each is used inside its file).

| File | Symbol | Evidence |
|---|---|---|
| src/game/app/survival-run.ts | SURVIVAL_ROUNDS_PER_LEVEL | 0 outside refs, 2 inner |
| src/game/app/survival-run.ts | SURVIVAL_LIFE_MAX_PM | 0 outside refs, 6 inner |
| src/game/app/training-panel-view.ts | drillRowsFor | 0 outside refs, 2 inner |
| src/game/app/vs-montage-play.ts | applyMontageStep | 0 outside refs, 2 inner |
| src/game/audio/arcade-cues.ts | GEM_PICK_CUES | 0 outside refs, 2 inner |
| src/game/audio/arcade-cues.ts | GEM_FIZZLE_CUES | 0 outside refs, 2 inner |
| src/game/fx/ash-maw-paint.ts | MAW_TEETH | 0 outside refs, 3 inner |
| src/game/fx/frost-rim.ts | FROST_RIM_COLOR | 0 outside refs, 2 inner |
| src/game/fx/hero-shade.ts | SHADE_MAX_BOOST | 0 outside refs, 3 inner |
| src/game/fx/hero-shade.ts | SHADE_MAX_DIM | 0 outside refs, 3 inner |

Remaining: about 160 more unreferenced exports, mostly option/result interfaces and constants. Left for a later pass.
