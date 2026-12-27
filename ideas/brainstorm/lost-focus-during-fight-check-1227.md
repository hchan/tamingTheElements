---
status: brainstorm
added: 2026-12-27
priority: medium
class: bug
---
# Leaving the game window mid-fight never leaves a player stuck

Real window focus loss (switching window or browser tab in a fight) has not been tried. Risks: a held key or gamepad button stays down, sound keeps
playing or stays silent, the fight fast-forwards on return, an Online match stalls for the other player, a menu loses its place.

- Goal: check each case (keyboard, two players on one keyboard, gamepad, pause menu, round intro, Online) against the code and with local tests.
- Acceptance: every fault found is fixed with a test that fails without the fix, or written up here.
