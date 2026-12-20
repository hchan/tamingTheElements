---
status: done
priority: medium
added: 2026-11-29
---

# Procedural FX: hurl rock invisible, hoof crash reads as spokes, rake tint

sim: no | size: small | blocked-by: none

Follow-up to [procedural-fx-screenshots-owed](../done/procedural-fx-screenshots-owed.md). Real-game screenshots from branch `procedural-fx-shots` (spec `tests/e2e/procedural-fx-shots.spec.ts`, shots in `.scratch/procedural-fx/*.png` of the `procedural-fx-shots` worktree) show:

1. **Quarrak hurl rock draws nothing.** At tick 8 with the foe 500 px away, no rock, debris or trail is visible although the ability fired (the bar shows Hurl Rock on a 2 s cooldown; the foe took no damage that frame).
2. **Nykra hoof crash reads as blue-white spokes** at tick 5, not the flat ellipse ring the code describes.
3. **Talon rake reads cyan**, not `RAKE_CORE_COLOR` (bone 0xe6d9b8); probably a hit spark layered over it.
4. **Lure orb** is small at the caster's feet; subtle but acceptable (no change needed unless the owner asks).

## Slices

- Done slice: hurl rock (fx-hurl-hoof-vis, commit f946f584d). Shoot several ticks (for example 8, 14, 20, 30, 45) to find out whether the procedural rock draws at all; trace the `quarrak-fx` hurlRock path (`src/game/fx/quarrak-fx.ts`, its test, and the view that consumes it). Fix if it never draws. Acceptance: a real-game screenshot with the rock visible mid-flight, and clear after landing.
- Done slice: hoof crash (fx-hurl-hoof-vis, commit f946f584d). Shoot later ticks (5, 8, 12, 18) and compare with the ring the code describes (`src/game/fx/ability-aura*.ts`, `ability-motion-view.ts`). Decide whether the spokes are the intended early frame or a bug; fix the ring if a bug. Acceptance: a real-game screenshot showing the flat ellipse ring at its peak frame.
- Done slice: rake colour (fixed in 1affe3db5, idea procedural-fx-rake-colour-cyan). Confirm whether a hit spark is layered over the rake core; if so, make the rake core read bone (`RAKE_CORE_COLOR`) or tone down the spark. Acceptance: a real-game screenshot with a visibly bone-coloured rake, plus a shot with the effect cleared afterwards.
- Done slice: lure orb (optional; left as is, no change wanted). Leave as is unless the owner wants it larger; record the shot in the owning idea file.

## Result (fx-hurl-hoof-vis, 2026-11-29)

- Hurl rock: it did draw when the view saw each tick (the owed shot stepped 8 ticks in one go), but as a 26 px pebble. Now radius 40 with a 5-puff dust trail and a heavier outline.
- Hoof crash: the ring was a 70 px wide thin sand-brown line hidden under the fighters; the blue spokes are the hoofCrash sprite art. Ring now spans 2.6x the box, 6 px cream line with dark edge and a dust fill.
- Shots: `.scratch/fx/{before,}/` in worktree `fx-hurl-hoof-vis`, spec `tests/e2e/fx-hurl-hoof-visibility.spec.ts` (one frame per tick).
- Rake colour slice (3) not done; it stays open as its own idea. Lure orb left as is.

## Outcome

All slices shipped or closed: hurl rock and hoof crash in f946f584d (spec `tests/e2e/fx-hurl-hoof-visibility.spec.ts`), rake colour in 1affe3db5 (idea [procedural-fx-rake-colour-cyan](../done/procedural-fx-rake-colour-cyan.md)), lure orb left as is. The earlier OPEN bullets were stale.
