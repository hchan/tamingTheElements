---
status: idea
added: 2026-11-29
size: S
sim: no
---
# online-lobby-view-dom-test

Add a dom test for the online lobby view: LOBBY_ELEMENTS, pingWord, lobbyElementName, createLobbyView have no test refs.

Files: src/game/app/online-lobby-view.dom.test.ts

Acceptance: green under vitest --project dom; flipping a pingWord band turns it red; no banned words (Classic/Arcade/ruleset/Capture).
