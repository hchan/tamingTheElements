---
status: idea
added: 2026-11-28
priority: high
sim: no
size: S
blocked-by: lobby-08-backend-request
parent: online-lobby
---

# Live lobby: real-screen screenshot and Join-to-match acceptance

Goal: once the relay's lobby flag is on, take the owed real-game screenshot of the Online screen with the open-games list (Playwright, headless) and run a host plus Join pair through `pnpm online:live-match --lobby` to confirm MATCH_START arrives on the list socket and the pick screen follows (lobby-10 shipped against the fake relay and Harness only).
