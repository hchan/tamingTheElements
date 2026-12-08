---
status: done
added: 2026-11-28
priority: high
sim: no
size: M
blocked-by: none
parent: online-lobby
---

# Lobby screen under Online

Goal: DOM screen under the existing Online entry: open games list (host name, hero element, ping hint), Join, Host, and the current Find an opponent kept. Player words only. Real-game screenshot required. Depends on lobby-03.

What shipped: open-games list (online-lobby-view.ts, online-lobby.ts, online-lobby.css) rendering the lobby reducer, with Host, Cancel and Join; mounts above Back on the Online screen when `QuickDeps.lobby` is given (absent in the browser build until the service offers the lobby). DOM test uses the fake lobby relay. Find an opponent is unchanged.
