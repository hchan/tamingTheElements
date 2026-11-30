---
status: done
added: 2026-11-12
---

# Ranked ladder and seasons

Source of the idea: World of Warcraft arena PvP. WoW arena: rating from a 1500 start, matchmaking on hidden team strength, seasons with rewards and a title. For Online play: Elo or Glicko rating, seasons with reset, a rank badge on the profile. Needs a server; design only now.

## Progress

Slice 1 done (2026-11-29): pure Elo module `src/game/app/rating-elo.ts` with tests (start 1500, K 32, win/loss/draw, quarterly season id from a date string passed in, 50% soft reset, record and profile line text). No UI wiring yet.

Next slices:
1. Persist a `LadderRecord` in the save (src/core/save change; risk area, own WP).
2. Read-only rating line on the profile/Online screen using `ratingLine`.
3. Online results hook: call `recordMatch` after a ranked match with the opponent rating from the server.
4. Server: authoritative ratings, matchmaking on rating, season rollover, rewards and title (needs backend).
