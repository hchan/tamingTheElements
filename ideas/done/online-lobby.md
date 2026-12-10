---
status: done
added: 2026-11-17
sim: no
size: big
blocked-by: backend/AWS relay session
priority: medium
---

# Online lobby (AWS backbone later)

Owner idea, 2026-11-17: a LOBBY for Online play, with AWS as the backbone later.

Online play is WebSocket only (the WebRTC path was retired, see `docs/WEBRTC-PLAN.md` for history); quick match uses the relay in `src/core/relay/` (room-code rules in `src/game/net/relay.ts`) in builds that set `VITE_ONLINE_URL`. A lobby would let players find each other without exchanging anything out of band.

## Shape (sketch, not a plan)
- A hosted service (AWS: e.g. API Gateway WebSocket + Lambda/DynamoDB, or a small Fargate service) that does only signalling and presence: list open games, create/join a room, and relay match traffic (the WebSocket relay does this today); the deterministic sim needs no server authority.
- Lobby screen under the existing Online entry (no new menu item): open games list with host name, hero element, ping hint, Join button; Host button; optional quick match (random matchmaking).
- Same relay protocol as `src/core/relay/` (`docs/ONLINE-PROTOCOL.md`) so the current room code and a lobby are one client path (`relay.ts`); room codes stay as the private-game route.
- Needs: handshake of SIM_VERSION and flags before listing a game as joinable, room expiry (10 min today), rate limits, no accounts at first (anonymous display name), abuse/report later.

## Open questions
- Hosting cost and region; keep the free copy/paste path as the no-server fallback.
- Names and moderation; whether to add accounts.
- Public repo: no AWS account IDs, endpoints or keys in committed files (use `VITE_SIGNAL_URL` at build time).

Related: the Online join-flow redesign (planned 2026-11-17) should be lobby-ready: one Host/Join choice that a lobby list can later plug into.

## Sub-ideas (2026-11-28, high priority)
lobby-01 to lobby-09, chat-lobby-01, chat-lobby-02 (ask drafted, reply pending, in done/), chat-screenshot-verify in ideas/brainstorm/, chat-wire-report-button in ideas/done/.

## Closed 2026-12-10
Shipped: lobby protocol (LOBBY_LIST/LOBBY_ROWS in docs/ONLINE-PROTOCOL.md), lobby screen, quick match, display name, room expiry and private room code (done: lobby-01 to lobby-08, lobby-04-lobby-screen, lobby-10-live-lobby-link, online-quick-match, chat-lobby-01); the backend request is done (lobby-08-backend-request). The hosted service is the backend session's. Leftover live checks are carried by lobby-09-live-smoke, lobby-10b-live-screenshot-and-join-accept and online-p2-live-verify (brainstorm).
