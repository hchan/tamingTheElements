---
status: done
added: 2026-11-16
priority: medium
---

# Unique special (super) move presentation art per hero

Goal: for all 24 heroes (12 originals + 12 roster24) a unique special/super presentation: animation art, effects, a cut-in portrait and a freeze-frame look, so each super is recognisable at a glance.

Why: supers currently share a generic presentation (see [qa-r3-super-cinematic-hides-action](../done/qa-r3-super-cinematic-hides-action.md), [qa-r33-super-glow-subtle](../done/qa-r33-super-glow-subtle.md)).

- Size: L.
- Dependencies: links to [sf-super-cinematics](../in-progress/sf-super-cinematics.md) (super and tag cinematics, the camera and timing layer) and [roster24-ability-icons-fx-weather-art](../brainstorm/roster24-ability-icons-fx-weather-art.md) (ability art); final hero art ([roster24-art-redo](../done/roster24-art-redo.md)). Render-only; any sim timing change needs a SIM_VERSION bump and one sim agent at a time.
- GPU-suitable: yes for stills and cut-in portraits; animation and effects are Phaser-side.
- Owner-gated: yes (art look; show a sheet first).

## Progress note (2026-11-19)
Per-hero super cut-in backdrops queued: job g-20261119161632-b7a1 (12 heroes x 4 seeds, .scratch/plans/next-queue-b.json). Fetch, prefilter, art-director next.

## Closed 2026-12-10
Evidence: `src/game/fx/cutin-gate.ts` lists 12 roster24 heroes (`CUTIN_HEROES`) plus 9 originals (`ORIGINAL_CUTIN_HEROES`), 21 composites in `public/assets/img/cutin/` with approval records under `tools/assets/cutin-gen/provenance/`; the cinematic layer is ideas/done/sf-super-cinematics.md and ability art (open, not part of this idea) is [roster24-ability-icons-fx-weather-art](../brainstorm/roster24-ability-icons-fx-weather-art.md). Leftover (echo cut-in; cyclonius and fiara rejected, keep the generic band) is carried by [originals-super-cutins](../brainstorm/originals-super-cutins.md).
