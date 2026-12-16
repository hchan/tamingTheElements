---
status: done
added: 2026-12-16
priority: low
sim: no
---

# Mutation probe of app and scenes helpers (3)

Method as in mutation-probe-game-app-helpers-2-1216 (one perl mutation per run, sibling test only, reverted by checkout). src/game/state does not exist; 12 modules in src/game/app and src/game/scenes, 27 mutations; cases in src/game/app/app-scenes-3-mutation-probes.test.ts. No real bugs found.

| module | mutation | before | test added |
| --- | --- | --- | --- |
| mode-scaling, lobby-ping, board-held, online-chat-model, replay-ghost, training-ghost-pick, lead-names, daily-best-line | finite check, clamp 255, bucket bounds, ceil, pressed dedupe, blur, chat states, side swap, tick wrap, newest pick, fallback label, empty line | red x18 | |
| daily-pick | `& 3` to `& 1`; `n - 1` to `n - 2` | green | all four stages drawn; foe offset behind the hero reachable |
| training-combo | drop the damage compare | green | same hits, new damage is re-reported |
| board-split-flash | GAP 4 to 5 | green | gap exactly 4 at width 800 |
| tutorial-avoid | drop width check; drop height check; top not relative to canvas | green | zero width, zero height, top offset |
| board-split-flash | `<`, `>=`, `width - half` | red x3 | |
| scene-wipe | clamp removed | red | |
| scene-wipe | `ms > 0` to `>= 0` | green | none: equivalent (0 ms returns 0 either way) |
