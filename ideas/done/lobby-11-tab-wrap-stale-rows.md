---
status: done
added: 2026-12-01
priority: low
sim: no
size: S
blocked-by: none
parent: lobby-11-lobby-panel-polish
---

# Lobby: Tab wrap and aging rows

Done: Tab wraps inside the open-games panel (last stop to first, Shift+Tab first to last; keydown handler in online-lobby-view.ts, other Tab presses are left alone). Rows past `LOBBY_AGING_SEC` (75 % of the room life, `isAgingRow` in lobby-state.ts) render faded with an "Old" label (non-colour cue) before `staleRow` drops them; the view takes the controller clock as `render(state, nowMs)`. `?lobbyDemo=1` marks its last row as old. The earlier "no Tab handler" dom test still holds away from the panel ends.

Left: private-game share code (see lobby-11-lobby-panel-polish).
