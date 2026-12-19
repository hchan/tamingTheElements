---
status: done
priority: medium
added: 2026-12-17
---

# Multiplayer docs claims pinned (multiplayer-docs-claims-1217)

Checked docs/MULTIPLAYER-DESIGN.md, docs/ONLINE-LIVE-LOBBY-RUNBOOK.md and docs/WEBRTC-PLAN.md against the code.

Stale and fixed:
- MULTIPLAYER-DESIGN (resting): said a HELLO while resting gets ERROR `resting` plus close 4011. The relay closes with 4011 and sends no ERROR frame (`core-session.ts`); resting is announced by HTTP 503 from `/session` or `/ticket`.
- WEBRTC-PLAN (state table and WP goal): said rollback is opt-in via `?ff=rollback`. Rollback is the Arena default (`ROLLBACK_WINDOW` 8); `?ff=lockstep` opts out to plain lockstep.

Checked and correct: room-code rules, 64 inputs and 4 hashes per packet, timeouts 250 and 1500 ticks, HASH_INTERVAL 50, reorder 8 frames, 40 ms, 512 lead, RESTING_CLOSE_MS 60 s, client queue cap 256, runbook 150 frames/s, 12 runs, flags and OK line. The removed WebRTC files in the plan are flagged as history by its banner.

Pinned by tests/repo/multiplayer-docs-claims.test.ts (10 tests).
