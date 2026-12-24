---
status: idea
added: 2026-11-28
priority: medium
sim: no
size: M
blocked-by: backend-session
parent: online-lobby
---

# Live lobby smoke through the scripted runner

Goal: tools/live-match.ts path for host and join via the lobby, 150 frames/s cap, address from env only. 12-run pass is the bar. Blocked on lobby-08.

## Progress (2026-11-28)

Offline part done: `tools/live-lobby-smoke.ts` (`pnpm online:live-match --lobby`, 12 runs, address from env, only counts printed) with tests against FakeLobbyRelay in `tests/repo/live-lobby-smoke.test.ts`. Remaining: live acceptance (12-run pass) once lobby-08 turns the lobby flag ON; ROOM_JOIN to a match is not covered (the fake relay has no join).

## Progress (2026-11-29)

Join slice done offline: `runLobbyJoinSmoke` in `tools/live-lobby-smoke.ts` (host opens, guest ROOM_JOIN, both get MATCH_START with slots 0/1 and one match id; 2 frames per run), tested against FakeLobbyRelay with `matchOnJoin` in `tests/repo/live-lobby-smoke.test.ts` (plus a failing case when no MATCH_START arrives). Nothing was run against the live relay.

The `--lobby-join` flag is on main (tools/live-match.ts:124-158, done/lobby-join-flag-live-match.md). Owner-only live step left: the 12-run live pass for `--lobby` and the join variant once lobby-08 turns the lobby flag ON, one live runner at a time, address from env.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- OPEN slice: the live run against the backend (blocked-by backend-session); only the offline part is done.

- OPEN slice: guest-HUD live check (from online-p2-live-verify): two headless clients on one match; on the guest (side 1) Tag during bench cooldown, refused Swap, empty-meter Super, stunned Charge and Run on cooldown must show the guest's own hero, meter and clock; repeat on the host (side 0 unchanged); screenshot both HUDs.
- OPEN slice: lobby screenshot and Join accept (from lobby-10b): real-game screenshot of the Online open-games list once the relay lobby flag is on, plus `--lobby` and `--lobby-join` confirming MATCH_START on the list socket and the pick screen following (offline spec and screenshots already done).
- OPEN slice: backend ask, pre-match chat channel (from chat-lobby): CHAT 0x70 is match-scoped, so lobby chat needs a relay matchId or channel id for room chat.
- OPEN slice: backend ask, per-player mute token (from chat-lobby): needs a stable relay peer token in ROOM_PEER or MATCH_START.

Merged from (2026-12-12): chat-lobby, online-p2-live-verify, lobby-10b-live-screenshot-and-join-accept

## Run steps

Merged 2026-12-10: lobby-live-match-join-flag-owner-run

1. Set the relay address in the environment only (never print or commit it); one live runner at a time.
2. `pnpm online:live-match --lobby` runs the 12-run lobby pass (`LOBBY_PASS_RUNS` in `tools/live-match-constants.ts`); expect exit 0.
3. `pnpm online:live-match --lobby-join` runs one host/guest join (2 frames); it prints `lobby-join: OK`.
4. Client-sent frames stay at or under 150/s total. Add `--trace` only for debugging (redacts tokens).
5. Report both results back; then close this idea. The live run is shared with lobby-10b-live-screenshot-and-join-accept.

## Progress 2026-12-23 (audit, brainstorm-stale-progress-1223)

No stale claim: no lobby or live-match commit on main since 2026-12-19. Offline runner and join variant are done; the live 12-run pass and the OPEN slices above are all blocked on `TTE_RELAY_URL` and the backend session. Next slice: none for a builder.
