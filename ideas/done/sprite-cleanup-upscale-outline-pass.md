---
status: done
added: 2026-11-16
priority: medium
---

# Sprite cleanup, upscale and outline consistency pass (all 24 heroes)

Goal: one pipeline pass over all 24 hero sprites: clean fringes and stray pixels, upscale where small, and unify outline weight and colour so the 12 originals and 12 roster24 heroes read as one set.

Why: mixed outline styles and sizes are the most visible inconsistency (see [hero-art-audit-2026-11-15](../done/hero-art-audit-2026-11-15.md), [bigger-hero-sprites](../done/bigger-hero-sprites.md), [hero-sprite-grading](../done/hero-sprite-grading.md)).

- Size: M.
- Dependencies: roster24 art finalised first; no sim change, but baked sheets and the asset manifest change (one agent at a time on the manifest).
- GPU-suitable: yes for upscaling; cleanup and outline unification are CPU scripts in tools/.
- Owner-gated: yes (changes the look of released heroes; compare before and after sheets).

## Closed 2026-12-10
Evidence: upscale shipped ([bigger-hero-sprites](./bigger-hero-sprites.md)); outline softening and grade shipped at load time ([hero-sprite-grading](./hero-sprite-grading.md), `src/game/fx/hero-grade.ts`); fringe cleanup and rim tooling exists as `tools/assets/hero-finish.ts` (phase 1, guarded by [hero-finish-released-roster-guard](./hero-finish-released-roster-guard.md)); its 2026-11-19 art-director verdict chose rim only, no outline unification, so that bullet is superseded. Any further re-bake or wiring of finished frames into the sheets is art work owned by the tte-art-gpu-server session (see [hero-art-and-rigging](../epics/hero-art-and-rigging.md)); no narrower idea is filed for it.
