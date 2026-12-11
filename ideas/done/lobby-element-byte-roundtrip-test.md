---
status: done
sim: no
size: S
added: 2026-12-08
---

# Lobby element byte round trip test

`heroElementByte` (online-lobby-link.ts, WIRE_ELEMENTS) encodes and `lobbyElementName` (online-lobby-view.ts, LOBBY_ELEMENTS) decodes the
element wire byte, but no test checks one against the other. Add a case in `src/game/app/online-lobby-link.test.ts` looping every
`CHARACTERS` entry: `lobbyElementName(heroElementByte(c.id)).toLowerCase() === c.element`. No source change.
