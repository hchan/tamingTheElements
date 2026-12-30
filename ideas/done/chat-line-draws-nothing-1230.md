---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# chat-line-draws-nothing-1230

An online chat line made only of invisible characters that are not in the relay's blank list (Hangul filler, blank Braille,
left-to-right mark, variation selectors) showed as an empty line.

## Outcome

Such a line is neither shown nor sent (`net/ws/chat-channel.ts`), by the same check as the open-games list's names
(`net/ws/draws-nothing.ts`). The relay's rules are unchanged. Test: `src/game/net/ws/chat-channel-invisible.test.ts` (failed
first). No browser run.

## Files

- `src/game/net/ws/chat-channel.ts`
- `src/game/net/ws/draws-nothing.ts`
