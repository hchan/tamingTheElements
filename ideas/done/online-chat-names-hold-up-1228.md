---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Online chat no longer takes the keys of a fight, and Mute lasts over Play again

## Goal

Find and fix faults a player would notice in Online chat, emotes, display names and the chat report and off setting: typing
around the start of a fight, odd names and messages, messages that arrive late, and settings changes.

## Files

- `src/game/app/online-chat.ts`
- `src/game/app/online-chat-faults.dom.test.ts`
- `src/game/app/online-quick.ts`
- `src/game/app/online-quick-flow.ts`
- `src/game/app/online-quick-rematch.ts`
- `src/ui/pad-nav.ts`
- `src/ui/pad-nav.dom.test.ts`
- `src/game/app/replay-viewer.ts`
- `docs/TESTING.md`
- `src/game/app/replay-viewer.dom.test.ts`
- `ideas/done/replays-hold-up-1228.md`

## Outcome

Five faults, each fixed with a test that failed before the fix.

In `src/game/app/online-chat-faults.dom.test.ts`:

- A fight that started while the chat had the focus (a line sent during the hero pick leaves it there) kept it: movement and
  attack keys typed into the chat. So did a click on the arena during a fight. The chat now lets go, except that a half
  typed line keeps the box when the fight starts.
- "Play again" against the same opponent switched "Mute opponent" off. It now stays on; a new opponent starts unmuted.
- Lines that arrived while chat was set to Off appeared, with an unread mark, after switching it back on. They are dropped.
- Enter on a focused button (Play again, Back) opened the chat instead, with numpad Enter or with Enter taken off Hero 2.

In `src/ui/pad-nav.dom.test.ts`:

- Gamepad B with the focus in the chat box left the Online screen. It now closes the chat.

Clean: text goes in as text only, long words wrap, byte limits never cut a character, direction marks are stripped from
messages, frames are filtered by match and client, a refused name save says so, Escape in the chat closes only the chat.

Not changed: an invisible letter (such as U+3164) passes the name and message checks, so a deliberate player can look blank.

Unproven: no browser run, so the focus changes are shown in happy-dom only; no real gamepad.
