---
status: in-progress
added: 2026-11-28
priority: high
sim: no
size: M
blocked-by: backend-session
parent: online-lobby
---

# Live lobby smoke through the scripted runner

Goal: tools/live-match.ts path for host and join via the lobby, 150 frames/s cap, address from env only. 12-run pass is the bar. Blocked on lobby-08.

## Progress (2026-11-28)

Offline part done: `tools/live-lobby-smoke.ts` (`pnpm online:live-match --lobby`, 12 runs, address from env, only counts printed) with tests against FakeLobbyRelay in `tests/repo/live-lobby-smoke.test.ts`. Remaining: live acceptance (12-run pass) once lobby-08 turns the lobby flag ON; ROOM_JOIN to a match is not covered (the fake relay has no join).
