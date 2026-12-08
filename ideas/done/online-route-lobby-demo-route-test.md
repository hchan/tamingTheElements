---
status: done
added: 2026-11-30
---

# Test lobbyDemoRoute (the ?lobbyDemo=1 Online route)

`lobbyDemoRoute` in `src/game/app/online-route.ts` has no test; `onlineRoute` does. Add a dom test in `src/game/app/online-route.dom.test.ts`: with `./online-lobby-demo` mocked, mount calls `mountLobbyDemo(container)` and unmount calls `unmountLobbyDemo`. Size S, dom project.
