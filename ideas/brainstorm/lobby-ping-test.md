---
status: brainstorm
added: 2026-11-29
---

# Unit test for src/game/app/lobby-ping.ts

sim: no | size: small | blocked-by: none

lobby-ping.ts (pingHintFromRtt, pingBucket) is only touched by view tests. Add src/game/app/lobby-ping.test.ts: undefined/0/negative/NaN rtt give 0, ceil to 10 ms units, clamp 1..255, bucket boundaries at PING_NEAR_MAX and PING_FAIR_MAX.
