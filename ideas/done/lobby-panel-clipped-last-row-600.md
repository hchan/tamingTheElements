---
status: done
added: 2026-11-30
priority: low
sim: no
size: S
blocked-by: none
parent: online-lobby
---

# Lobby panel: last row clipped at 600 px tall

At 1280x600 with 4 open games the list (max-height 40vh) cuts the fourth row's Join button in half with no scroll cue (see lobby-panel-screenshot-owed findings, rows4-600.png). Fix in online-lobby.css: raise the cap or add a visible scroll hint, then re-shoot with `tests/e2e/online-lobby-shots.spec.ts`.

Closed 2026-11-30: Merge lobby panel clip fix and online-lobby-shots tier (8db64d171)
