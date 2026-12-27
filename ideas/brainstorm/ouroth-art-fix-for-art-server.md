---
status: idea
added: 2026-11-29
priority: medium
---

# Ouroth (snake hero) artwork needs fixing, for the art session

Owner says the Ouroth artwork is wrong. This is a list of what is visible in the baked sheet `public/assets/img/sheets/ouroth.png` (240 px frames, rows idle, walk, cast, hurt, ko, victory, S and N viewed through `sheets.generated.json`), for the art session (`tte-art-gpu-server`) to act on. No art was generated or changed here. Rig: serpent body plan `tools/assets/portrait-rig/body_plans/serpent.py`, source `r24/ouroth`, KO keys in `ouroth-ko-keys.py`.

## What looks wrong in the baked sheet

1. **The body reads as a hollow ring, not a snake.** The lower coil is a thick flat torus with a dark hole through it and repeated triangular lava marks at an even spacing. It looks like a tyre or a stack of rings, not a continuous scaled body. The S-curve above it is a thin tube that does not visibly connect into the ring.
2. **Head is small next to the body and detached in tone.** The dragon head (glowing orange eyes and mouth, crest) is a bright sharp painting sitting on a soft dark tube; the neck joins with no shading transition.
3. **Almost no animation.** In the idle, walk, cast, hurt and victory rows the frames are near identical (a 1 to 3 px head sway). Walk does not slither, cast does not rear or strike, victory does not rise. Moving or casting reads as a still image sliding along the floor.
4. **Cast has no wind-up or strike pose.** Its two attacks (see `src/game/fx/ouroth-fx.ts`, hitbox sizes) need a visible coil-and-lunge so the box matches the art; today the frame the hit lands on is the idle pose. See also `ouroth-wyrm-coil-inside-body-miss.md` and `qa-hero-ouroth-wyrm-coil-overlap-deadzone.md` (the hit box lands inside the body).
5. **Hurt and KO rows only shrink or dim.** The hurt row is the idle pose with a tilt; the KO frames show the whole ring dropping and shrinking rather than the body going slack along the ground.
6. **Direction rows are one painting.** E, SE, S, N and NE are the same side painting with offsets (known portrait-rig limit, ADR 0020), so a snake facing the camera or away shows its side. A true S (head toward the viewer) and N (head away, coil toward the viewer) would help.
7. **Ground contact and scale.** The soft contact shadow is wider than the coil base and the coil seems to float slightly; the silhouette is tall and narrow (about 0.6 of the frame width) next to the broad quadrupeds, so its box looks small at fight scale.
8. **Facing.** The E row looks east (head to the right), so the renderer needs no flip for it (checked 2026-11-29 in `src/game/assets/native-facing.ts`).

## For the art session

- Repaint or re-rig so the body is one continuous scaled serpent with a visible path from head to tail tip, no hole in the middle coil.
- Give walk a lateral wave, cast a rear-then-strike, hurt a recoil, KO a slump along the ground, victory a rise.
- Keep the grim, textured, desaturated look and the lava seams; keep the head design if the owner likes it.
- Art director approval applies as usual before anything ships.


## Progress (2026-12-17, art director verdict)

PARTIAL APPROVE of c038768c4 (pose boost script: walk, cast, hurt, KO, victory). KO slump clearly visible; walk/cast/hurt changes subtle; no regression, no hard reject. Open (needs regeneration, GPU one job at a time, original-vs-new sheet first per hero-art rule): hollow-ring body, head tone, true S and N views, shadow width, scale. Plan: .scratch/ouroth-plan.md in the builder worktree (ranks 6-10).

## Progress (2026-12-17, margin fix)

Pose boost KO frames 2 and 3 (all five directions) reached the cell edge (margin 0). `ouroth-pose-boost.py` now shrinks the horizontal scale in 0.02 steps until every frame keeps 3 px to the cell edge (`fit()`); only ko 02/03 changed (E: scale 1.26 to about 1.12 equivalent, slump shape and lean kept). post-bake.json hashes, ouroth sheet and sheets.generated.json regenerated; `assets:bake --check` green. Before/after crop of ko/E/02: `imgWorkArea/verdicts/ouroth-art-fix-for-art-server/`. The prep.lock.json failure was an unrelated rokcore portrait re-matte (3e0601cd0): only the rokcore `portrait` input hash was updated; rokcore `parts/body.png` was NOT re-prepped (would change its rig and need a re-bake), so rokcore still needs a prep + bake by its owner.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

Point 7 (scale) is partly addressed: Ouroth is drawn at 0.55 display scale so the wyrm matches its box (9d9071804, ouroth-drawn-too-big-1220). The art points that need regeneration (hollow-ring body, head tone, true S and N views, shadow width) are unchanged and still owned by the art session. Next slice: art-session regeneration with the original-vs-new sheet first; no builder brief.

## Outcome

Declined on 2026-12-27. Ouroth is a released hero and its art still looks wrong, so this is a visible gap.

- Checked in `public/assets/img/sheets/ouroth.png`: the lower coil is still a dark ring with a hole in every frame, idle, walk and cast look nearly the same, the north and south rows show a side view, and the knock-out frames do flatten.
- What was done since filing: a pose boost (c038768c4, c8197e10d; art director verdict partial approve) and a smaller display scale, 0.55, so the wyrm matches its box (9d9071804, [ouroth-drawn-too-big-1220](../done/ouroth-drawn-too-big-1220.md)).
- Why not now: the remaining points need new source art generated on the GPU PC, an original-versus-new comparison, a re-rig and a re-bake, with no approved candidate in hand. That is more than a day of art work with an uncertain yield.
- What a player loses: Ouroth keeps reading as a ringed tube more than a snake.
