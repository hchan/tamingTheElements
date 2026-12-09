---
status: idea
added: 2026-11-18
sim: no (art, aspect ratios) | size: large | blocked-by: art-director approval; giant-heroes-size-for-speed (related, sim)
priority: medium
---

# Hero silhouette proportions (different lengths and widths)

Owner (2026-11-18): elementals, probably all, should have different lengths and widths, so heroes read apart by silhouette (tall and thin, low and wide, long serpent, round boulder), not only by colour.

Related, not the same: `ideas/brainstorm/giant-heroes-size-for-speed.md` is UNIFORM scale (a size multiplier that trades speed for strength, a sim change). This idea is art-side aspect ratio.

- First example from the owner: the red dragon (Sindarosa, `sindarosaLarge.png`) should be LONGER (body and tail stretched along the facing axis), not the near-square pose it has now.
- Audit: bounding-box width/height of every released and roster24 Large sprite; list heroes with near-identical aspect (most sit near square in a 400x400 cell).
  - Measured 2026-11-29 with `python3 -I tools/assets/sprite-aspect-audit.py` (opaque bbox, alpha > 16, `public/assets/img/map/<hero>Large.png`, all 24 hero sheets), sorted by aspect (w/h):

    | hero | cell | bbox w x h | aspect |
    |---|---|---|---|
    | umbrel | 319x360 | 299 x 340 | 0.88 |
    | ouroth | 357x370 | 337 x 350 | 0.96 |
    | zephra | 335x340 | 315 x 320 | 0.98 |
    | hyalia | 286x290 | 266 x 270 | 0.99 |
    | glimmaw | 317x320 | 297 x 300 | 0.99 |
    | rokcore | 400x400 | 397 x 400 | 0.99 |
    | quarrak | 410x412 | 390 x 392 | 0.99 |
    | pax | 400x400 | 391 x 393 | 0.99 |
    | morblass | 400x400 | 399 x 400 | 1.00 |
    | treenoc | 400x400 | 399 x 400 | 1.00 |
    | ishimi | 400x400 | 400 x 400 | 1.00 |
    | lavax | 400x400 | 398 x 398 | 1.00 |
    | sindarosa | 400x400 | 399 x 399 | 1.00 |
    | curomo | 400x400 | 400 x 398 | 1.01 |
    | wispera | 400x400 | 349 x 347 | 1.01 |
    | abyssor | 410x404 | 390 x 384 | 1.02 |
    | fiara | 400x400 | 400 x 392 | 1.02 |
    | kindrel | 300x291 | 280 x 271 | 1.03 |
    | cyclonius | 400x400 | 399 x 383 | 1.04 |
    | echo | 400x400 | 393 x 363 | 1.08 |
    | durrok | 420x376 | 400 x 356 | 1.12 |
    | nykra | 360x299 | 339 x 279 | 1.22 |
    | brazgor | 400x314 | 380 x 294 | 1.29 |
    | vortigal | 400x238 | 380 x 218 | 1.74 |

    Within-5% clusters: 14 heroes sit at 0.96-1.01 (ouroth, zephra, hyalia, glimmaw, rokcore, quarrak, pax, morblass, treenoc, ishimi, lavax, sindarosa, curomo, wispera); abyssor, fiara, kindrel, cyclonius at 1.02-1.04; echo and durrok at 1.08-1.12. Only umbrel (tall), nykra, brazgor and vortigal (wide) stand apart. Sindarosa is 1.00, so the owner's "longer dragon" and Curomo "long serpent" targets both start from square; the cells were cropped to the art, so the near-square ratio is the art itself, not padding. The in-sheet 80 px frames (`sheets/<hero>.png`) were not measured.
- Per-hero target proportion in the art brief (for example Cyclonius tall funnel, Curomo long serpent, Rokcore broad golem, Umbrel tall and narrow).
- Pipeline: ControlNet from a silhouette mask of the target proportion, so generation keeps the shape (see the Cyclonius discussion). Do not squash an existing sprite non-uniformly.
- Check hitbox and sim: art aspect must not change sim data; if hitbox should follow, that is a separate sim idea needing design approval.
- Check the pan camera, HUD portraits and hero select cells still frame non-square sprites.
- Never redesign a released hero without the side-by-side in chat first.
