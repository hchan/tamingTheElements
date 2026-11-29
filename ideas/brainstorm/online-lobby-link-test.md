---
status: brainstorm
added: 2026-11-29
---

# online-lobby-link unit test

sim: no | size: small | blocked-by: none

`src/game/app/online-lobby-link.ts` has no dedicated test. Add `src/game/app/online-lobby-link.test.ts` (plain node, no DOM) covering `heroElementByte` (every `CHARACTERS` id maps to a stable byte in range, unknown ids do not throw) and `clientLobbyLink` over a fake `LobbyClient` (`sendFrame`, `onFrame`, `welcomeFrame` are forwarded and unsubscribe works). Do not touch `startQuickLobby` or `showListButton` (DOM). Mutation-check one assertion before committing.
