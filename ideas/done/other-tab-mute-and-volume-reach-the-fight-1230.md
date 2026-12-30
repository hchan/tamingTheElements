---
status: done
added: 2026-12-30
priority: low
sim: no
class: bug
---
# Mute or a volume changed in another tab did not reach a running fight

The fight's sound read the saved mute choice and volumes only when it was built, so muting (or turning the music down) on
Settings in a second tab left this tab's fight at its old level, though Reduce motion and the key bindings follow other tabs.

## Outcome

The fight's sound watches both saved keys until it is disposed.
Test: `src/game/audio/other-tab-sound-choice.dom.test.ts`.
