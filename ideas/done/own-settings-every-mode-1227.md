---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# Own keys and settings hold in every mode, and clicking a Training, chat or match menu button no longer takes the keys from the fight

## Goal

Earlier checks covered these settings in ordinary fights; in Training, the replay viewer and Online they were checked only by reading the code.
In the real game (headless, PC), rebind movement and two attack keys, turn volume down, mute, and switch on high contrast and Reduce motion.
Then check Training, a watched replay, an Online match between two local pages and local two-player: the new keys act, the old keys do nothing,
the on-screen key labels and prompts show the new keys, and sound and contrast follow. Fix faults a player would notice, each with a failing
test. A clean result is valid.

## Files

- `src/game/app/training-panel-view.ts`
- `src/game/app/training-panel-view.dom.test.ts`
- `src/game/app/online-chat-view.ts`
- `src/game/app/online-chat-view.dom.test.ts`
- `src/game/app/online-quick-view.ts`
- `src/game/app/online-quick-view.dom.test.ts`

## Outcome

The settings held. Buttons that kept the focus after a mouse click did not, with default keys as much as rebound ones.

Faults fixed, each test failing without its fix:

- Training: after clicking a panel button, Space and Enter attacks pressed it again (the dummy changed mode).
  Test: `src/game/app/training-panel-view.dom.test.ts`.
- Online match menu: after clicking the menu button, or closing the menu with Escape, the next Space attack opened the menu
  again. Escape now hands the focus back to the fight when it closes the menu; Tab still reaches the button.
  Test: `src/game/app/online-quick-view.dom.test.ts`.
- Online chat: clicking Report or the "Hide rude words" text left it focused. The dock keeps every key to itself, so after
  the text click the fighter did not move. Test: `src/game/app/online-chat-view.dom.test.ts`.

Checked in the real game on the PC (headless Chromium, temporary spec since removed), with movement on the number pad,
attacks on P and Num 0, music 20, effects 30, high contrast and Reduce motion:

- Training: the new keys moved, both rebound attack keys used their moves, and the old keys did nothing.
- Local two-player: Player 1's new movement keys and first attack worked, the old keys did nothing, and Player 2's keys
  worked. The action bar, keys hint and Versus lesson card showed the new keys.
- Online quick match between two local pages: the new movement keys worked, the action bar showed the new keys.
- Versus, local, Training, replay viewer and Online: the volume, contrast and motion settings applied from the first frames;
  mute (Ctrl-M in Versus) carried into local, Training and the replay viewer. Bindings and settings survived a reload.
- The fixed keys F (full screen), T (chat) and J (join in) do not double up with a rebound key: F cannot be bound, and the
  other two step aside (read in the code; only T was pressed in the game).

Not proven: sound was read from the audio gain values, not heard; attacks were not measured in the online match; the replay
viewer was watched with one recorded fixture; hosted rooms (only quick match was played); gamepads; a headed browser. The
online movement numbers include arena drift and round resets, so they show direction of control, not distances.
