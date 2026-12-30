---
status: done
class: bug
added: 2026-12-29
priority: low
size: small
sim: no
---
# Chat turned off in a second tab holds in the open Online screen

## Goal

An Online screen already open kept the Chat choice it loaded, so after Off (or Emotes only) was picked in another tab it went on
showing the opponent's text until a reload.

## Files

- `src/game/app/online-chat.ts`
- `src/game/app/online-chat-setting.ts`
- `src/game/app/online-chat-two-tabs-1229.dom.test.ts`
- `docs/qa-regressions/2026-12-29-chat-off-second-tab.md`

## Outcome

The open screen now takes over the other tab's choice: the chat dock, the input, the Chat select and its hint. Test:
`src/game/app/online-chat-two-tabs-1229.dom.test.ts` (failed on the old code). No browser run, not tried in two real tabs.
