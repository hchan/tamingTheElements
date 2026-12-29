---
status: done
added: 2026-12-28
priority: medium
sim: no
class: bug
---

# The story's Skip button now tells a keyboard player that Enter skips.

A sweep of the computer-versus-computer demo fight and of a player who does nothing: the menu left alone, and the
screens that are only watched.

## Files

- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`

## Outcome

Fixed: each story page says "Press any key to continue", but Enter ends the whole story (a recorded choice, PARITY V22).
Nothing on screen said so. The button now reads "Skip (Enter)", as it reads "Skip (B)" for a gamepad. The keys behave as
before. Test: `src/game/scenes/cinematic-pad.dom.test.ts` (failed on the old label). No screenshot was taken.

No computer-versus-computer demo fight exists for players. Nothing starts when the main menu is left alone, and
`?ff=arenaDemo` is read only in development and test builds (`src/game/platform/flags.test.ts`). The fights a player can
watch are replays, swept the same day in `replays-hold-up-1228`.

Read and left alone: held keys and pad buttons on the story, reduced motion on the story and the menu, "Watch the story"
writing no save, and the menu running no timer or sound.

Not changed: a replay opened from a shared link says "YOU WIN" or "YOU LOSE" from Player 1's side to whoever watches.
The replay file does not say who is watching.
