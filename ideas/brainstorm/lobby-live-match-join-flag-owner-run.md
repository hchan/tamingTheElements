---
status: idea
added: 2026-11-29
sim: no
size: S
priority: medium
---

# Lobby live-match join flag: owner run

Owner steps after lobby-09: once lobby-08 turns the lobby flag on, run the 12-run live pass for `--lobby` and the join variant of `tools/live-match.ts`. One live runner at a time, address from env only (never printed or committed), at most 150 client-sent frames/s.

## Run steps

1. Set the relay address in the environment only (never print or commit it); one live runner at a time.
2. `pnpm online:live-match --lobby` runs the 12-run lobby pass (`LOBBY_PASS_RUNS` in `tools/live-match-constants.ts`); expect exit 0.
3. `pnpm online:live-match --lobby-join` runs one host/guest join (2 frames); it prints `lobby-join: OK`.
4. Client-sent frames stay at or under 150/s total. Add `--trace` only for debugging (redacts tokens).
5. Report both results back; then close this idea.
