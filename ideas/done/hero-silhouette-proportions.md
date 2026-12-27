---
status: done
added: 2026-11-18
sim: no (art, aspect ratios) | size: large | blocked-by: art-director approval; giant-heroes-size-for-speed (related, sim)
priority: medium
---

# Hero silhouette proportions (different lengths and widths)

Owner (2026-11-18): elementals, probably all, should have different lengths and widths, so heroes read apart by silhouette (tall and thin, low and wide, long serpent, round boulder), not only by colour.

Related, not the same: `ideas/brainstorm/giant-heroes-size-for-speed.md` is UNIFORM scale (a size multiplier that trades speed for strength, a sim change). This idea is art-side aspect ratio.

- Audit done (ideas/done/sprite-aspect-audit.md, `python3 -I tools/assets/sprite-aspect-audit.py`, 2026-11-29): 14 of 24 heroes sit at aspect 0.96-1.01 (near square, including Sindarosa 1.00 and Curomo 1.01); only umbrel (0.88), nykra (1.22), brazgor (1.29) and vortigal (1.74) stand apart. Rerun the script for the full table.
- Owner examples: Sindarosa (`sindarosaLarge.png`) LONGER along the facing axis; Curomo a long serpent; Cyclonius a tall funnel; Rokcore broad; Umbrel tall and narrow.

## Remaining item (trimmed 2026-12-10)
Art redo of the near-square heroes to per-hero proportions, owned by the tte-art-gpu-server session (silhouette-mask ControlNet via `tools/assets/roster24-art/make-control.py`; never squash a sprite non-uniformly; side-by-side in chat before redesigning a released hero; art-director approval). After new art lands, check pan camera, HUD portraits and hero-select framing for non-square sprites. Hitbox follow-up is a separate sim idea needing design approval.

## Decision 2026-12-16

Owner delegated: keep as is; art-session-owned and blocked on art-director. Not moved.

## Guard 2026-12-19

`tests/repo/hero-face-sheet-aspect.test.ts` now fails loudly if a hero small sheet is not 4 square frames (what `.heroFace` 400% 100% needs) or if `.tsFace.tsPainted` stops using `background-size: contain` (see ideas/done/hero-face-sheet-aspect-guard-1219.md). The pan camera and HUD portrait checks remain.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: no art or aspect commit on main since 2026-12-19 beyond the guard test. Next slice: art redo owned by the tte-art-gpu-server session after art-director approval; not a builder brief.

## Outcome

Declined on 2026-12-27. The art redo was not done, and this is a visible gap: many heroes share a near-square outline.

- The recorded audit ([sprite-aspect-audit](../done/sprite-aspect-audit.md), 2026-11-29) found 14 of 24 heroes at aspect 0.96 to 1.01; only umbrel, nykra, brazgor and vortigal stand apart. It was not re-run for this triage (the script needs PIL).
- What exists: that audit, a guard test (`tests/repo/hero-face-sheet-aspect.test.ts`), and size differences from [giant-heroes-size-for-speed](../done/giant-heroes-size-for-speed.md), which draws Rokcore and Ishimi bigger but scales uniformly, so their shape is unchanged.
- Why not now: it means regenerating, rigging and baking many heroes, several of them released ones that must not be redesigned without an original-versus-new comparison. That does not fit before 2026-12-31.
- What a player loses: telling heroes apart by shape alone; they still differ by colour, detail and in some cases size.
