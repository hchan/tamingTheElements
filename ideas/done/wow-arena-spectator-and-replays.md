---
status: done
added: 2026-11-12
---

# Spectator and kill cam

Source of the idea: World of Warcraft arena PvP. Spectate a live match with team health frames and cooldown trays; replay the last KO. Replays exist (deterministic), so this is mostly view work. Ties to replays-and-training.

## Progress

Existing: replay viewer (src/game/app/replay-viewer.ts: pause/speed/step, hash verify, input display, share text), PlaytestRecorder, results "Download replay". Done 2026-11-29 (slice 1): results screen "Watch replay" opens the viewer on the match just played.

Remaining slices:
1. Replay last KO only: needs start-at-tick seek in src/scenes/launch (fast-forward from tick 0 with hidden rendering is view-only; snapshots may touch core).
2. In-match kill cam (slow-mo last hit before results): view-only, uses the event stream.
3. Spectator frames (team health, cooldown tray) over a replay: HUD reuse, no sim change.
4. Live spectate of an online match: backend dependent.
