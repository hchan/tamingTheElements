---
status: done
added: 2026-11-30
---

# Online lobby link: dom test for the "Show open games" button

`showListButton` (src/game/app/online-lobby-link.ts:93) has no test; the sibling `online-lobby-link.test.ts` is node-only. Add `src/game/app/online-lobby-link.dom.test.ts`: the wrapper holds `button#lobbyShow`, `type=button`, text "Show open games", and a click calls `onClick` once.
