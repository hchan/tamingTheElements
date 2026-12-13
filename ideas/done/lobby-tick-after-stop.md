---
status: done
added: 2026-12-13
priority: medium
---

# Lobby tick re-arms its timer after stop

In `mountLobby`, `tick` pushed an event that could reach `onMatch`/`onState`, which called `stop()`; `tick` then still ran
`d.after(...)`, leaving an orphan timer. Fixed by checking `stopped` after the push. Test: online-lobby.dom.test.ts "a stop during a tick leaves no timer pending".
