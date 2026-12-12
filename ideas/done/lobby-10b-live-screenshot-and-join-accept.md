---
status: done
added: 2026-11-28
priority: medium
sim: no
size: S
blocked-by: lobby-08-backend-request
parent: online-lobby
---

# Live lobby: real-screen screenshot and Join-to-match acceptance

Goal: once the relay's lobby flag is on, take the owed real-game screenshot of the Online screen with the open-games list (Playwright, headless) and run a host plus Join pair through `pnpm online:live-match --lobby` to confirm MATCH_START arrives on the list socket and the pick screen follows (lobby-10 shipped against the fake relay and Harness only).

Progress 2026-11-28: local half done. tests/e2e/online-lobby-live.spec.ts (long gate: two pages, full build, about 15 s) runs the real build on the Online screen against FakeLobbyRelay (new `matchOnJoin` option sends MATCH_START to host and guest on a join): host, list, Join, MATCH_START on the list socket, both pages reach the hero pick. Real-game screenshots: .scratch/lobby-10b/online-open-games.png and online-pick-after-join.png (attached to the e2e result). Still owed: `pnpm online:live-match --lobby` against the real relay; TTE_RELAY_URL was not set in the agent environment, so nothing live ran. Close this idea with "Shipped" after that run.

Progress 2026-11-29: re-checked. TTE_RELAY_URL was again unset in the agent environment, so the live run (`pnpm online:live-match --lobby`, then `--lobby-join`, at most 150 client frames/s, one live runner) is still owed; nothing else is left in this idea. The offline spec and screenshots from 2026-11-28 stand. Next step for whoever has the env var: run both modes, then mark this idea Shipped.

The live `--lobby` / `--lobby-join` run is shared with lobby-09-live-smoke (see its `## Run steps`); do it once for both.

Done 2026-12-12: merged into lobby-09-live-smoke (the remaining items are live-relay or backend only).
