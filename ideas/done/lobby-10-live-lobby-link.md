---
status: done
added: 2026-11-28
priority: high
sim: no
size: M
blocked-by: lobby-08-backend-request
parent: online-lobby
---

# Live lobby link and Join to match

Goal: supply `QuickDeps.lobby` in `browserDeps` from the real OnlineClient socket (LobbyLink over frames 0x24-0x27, display name from display-name.ts, hero element from the pick) and start the arena from `onMatch` (lobby-04 renders the list but ignores the match). Also pin the pingHint unit (the list buckets it as Near/Fair/Far by guess). Needs a screenshot of the real Online screen with the list.

Shipped: browserDeps now sets `liveLobby` (saved display name); the Online screen opens its own OnlineClient socket (`online-lobby-link.ts`: LobbyLink over raw frames via new `OnlineClient.onFrame/sendFrame/welcomeFrame`, WELCOME replayed), mounts the list, and a MATCH_START on that socket is adopted as the screen client (pick then play). Hero element from the current pick, pingHint pinned as RTT in 10 ms units (`lobby-ping.ts`: Near <= 60 ms, Fair <= 150 ms). Find an opponent closes the list socket. Tests: online-quick-live-lobby.dom.test.ts. Not done: real-screen screenshot (needs a relay with the lobby flag on).
