---
status: idea
added: 2026-11-28
priority: medium
---

# Treenoc sheet: soft grey ground shadow reads as a pale halo (art, art-director)

Found by qa-r73-treenoc-earth-intro-ghosted. Screenshot (real game, `?ff=arenaDemo&hero=treenoc&foe=rokcore`, PC lane): body is opaque dark brown, but the sheet (`public/assets/img/sheets/treenoc.png`) has about 25 percent of its non-empty pixels at alpha 1-254, mostly a baked grey ground-shadow ellipse under the tree, which on the dark earth floor reads as a pale patch with a halo. Painted heroes skip hero-grade, so code cannot touch it.

Next: art session re-bakes the Treenoc sheet without the baked shadow (the arena draws its own shadows), art-director approves. Do not iterate the body art.
