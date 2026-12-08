---
status: done
sim: no
size: S
added: 2026-12-08
---

# lobby-show-id-const

Export `LOBBY_SHOW_ID = 'lobbyShow'` from `src/game/app/online-lobby-link.ts`; use it for `btn.id` in `showListButton` and the four `click(n, 'lobbyShow')` calls in `src/game/app/online-quick-live-lobby.dom.test.ts`.
Acceptance: `git grep -n "'lobbyShow'" -- src` finds only the const definition; the dom test passes.
