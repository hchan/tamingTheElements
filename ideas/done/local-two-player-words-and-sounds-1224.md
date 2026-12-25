---
status: done
added: 2026-12-24
sim: no
size: M
priority: medium
class: bug
---

# Two players at one screen: spoken lines, sounds and the end card treat Player 1 as "you"

In a two-player fight the spoken lines say "Your" / "Enemy", "Low health" and "Super ready" are spoken for Player 1 only, PERFECT follows Player 1, and a Player 2 win gets the defeat sound and card colour. Name "Player 1" / "Player 2", cover both players and play the winning sounds and colours whoever wins. One-player, online and replay behaviour stays as it is. Builds on `fight-hud-words-truth-check-1224`.

## Outcome (2026-12-24)

With two local players, spoken lines name Player 1 / Player 2 (tags, defeats, supers, Super ready, burning, traps, Cleanse, gems, elementals), low health is watched for both, PERFECT goes to whoever earned it, a Player 2 win plays the winning cues and card colour, every card stat line says `P1:` and the tray under Player 2 says `P2` instead of `FOE`. One-player, online and replay words are unchanged.

Tests: `src/game/a11y/announcer-local-two.test.ts`, `src/game/hud/round-local-two.test.ts`, `src/game/scenes/local-two-sounds.test.ts`, `src/game/hud/tag-view.test.ts`, `src/game/hud/foe-tray.test.ts`.

Pictures (real game on the PC, throwaway spec): `.scratch/shots/p1-wins-round2-card.png`, `.scratch/shots/p2-wins-round2-card.png` (taken before the `P1:` / `P2` labels, which are covered by unit tests only). The results page ("Player 1 wins!" / "Player 2 wins!") was seen only as the page text in the failure snapshot, not as a picture. Sound was checked by test only.

Left alone: `src/game/fx/*` (defence, weather and terrain lines are still worded from Player 1, and the low-life vignette is Player 1's), and the elemental reload chime and low-life heartbeat follow Player 1.
