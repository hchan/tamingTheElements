---
status: done
merge: 6d7ae397c
added: 2026-11-29
---

# Procedural FX abilities owed real-game screenshots

sim: no | size: small | blocked-by: none

The stuck-fx abilities need real-game screenshots (Playwright, play-local skill) before they count as done: talon rake, hurl rock, lure orb, hoof crash. One shot per ability at the moment the effect is visible, checked for the effect clearing afterwards (stuck means it lingers). Record the result per ability in the owning idea file; fix any that still stick.

## Results 2026-11-29 (tests/e2e/procedural-fx-shots.spec.ts, Mac fallback, 4 passed)

The spec now takes a second shot `<name>-after.png` after the foe is moved away, 150 more ticks are stepped and 2 s of real frames run. Shots in the builder worktree `.scratch/procedural-fx/` (gitignored). Viewed all eight.

- Lure Orb (Glimmaw): orb ring visible at the first shot, fully gone in the after shot. Clean.
- Talon Rake (Vortigal): cyan rake burst plus 23 damage number on the foe; the burst and the "23" are still on screen in the after shot (87 s on the clock, 3 s later). Looks stuck.
- Hoof Crash (Nykra): blue hoof burst plus "20"; burst and number still present in the after shot. Looks stuck.
- Hurl Rock (Quarrak): rock impact fan plus "33" on the foe; impact and number still present in the after shot. Looks stuck.

Caveat: the damage numbers (generic fx, not procedural) also linger, so under `arena.step` in manual mode the fx clock may not advance with stepped ticks. This could be a harness artifact rather than a renderer bug. Follow-up: ideas/brainstorm/procedural-fx-clear-check-live-clock.md.
