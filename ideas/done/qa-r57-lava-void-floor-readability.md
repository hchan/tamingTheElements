---
status: done
added: 2026-11-27
priority: medium
---

# Hero readability on the lava and Void floors (art, from qa-r57)

Source: `ideas/done/qa-r57-findings.md` (art notes, kept as real work). Kindrel's sprite blends into the lava floor (`r-kindrel-hit.png`); Nykra is slightly translucent and weak on the Void floor (`r-nykra-hit.png`); Wispera's halo is hard to read. The Kindrel basic-hit spark was fixed on main (`64a0cd82`); the sprite contrast is still open.

Work: an outline or rim light for roster24 heroes on lava and Void floors, or a floor tone change on those stages. Art must match the rigged look; the art-director agent approves before the change goes to `public/assets`, and a real-game screenshot is needed for each stage.

Acceptance: art-director approval; screenshots of Kindrel on lava, Nykra on Void and Wispera's halo; no `src/core` change.

## Done

Kindrel got a pale cream rim and a 0.06 body lift, Nykra joined the ghost set (opacity regained), in src/game/fx/hero-grade.ts; Wispera already read fine. Art-director approved (4/4). No src/core change.
