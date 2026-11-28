---
status: idea
added: 2026-11-28
priority: high
sim: no
size: M
blocked-by: lobby-08-backend-request
parent: online-lobby
---

# Live lobby link and Join to match

Goal: supply `QuickDeps.lobby` in `browserDeps` from the real OnlineClient socket (LobbyLink over frames 0x24-0x27, display name from display-name.ts, hero element from the pick) and start the arena from `onMatch` (lobby-04 renders the list but ignores the match). Also pin the pingHint unit (the list buckets it as Near/Fair/Far by guess). Needs a screenshot of the real Online screen with the list.
