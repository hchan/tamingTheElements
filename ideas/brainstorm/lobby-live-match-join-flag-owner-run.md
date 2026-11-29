---
status: idea
added: 2026-11-29
sim: no
size: S
---

# Lobby live-match join flag: owner run

Owner steps after lobby-09: once lobby-08 turns the lobby flag on, run the 12-run live pass for `--lobby` and the join variant of `tools/live-match.ts`. One live runner at a time, address from env only (never printed or committed), at most 150 client-sent frames/s.
