---
status: done
sim: no
size: S
added: 2026-12-08
---

# One fillPercent and ceilSecs for the action bar and touch controls

The meter percent formula exists three times (touch-controls fill, action-bar fillNote, meterLabel) and both files keep a local TICKS_PER_SEC and ceil-seconds code. Add fillPercent to meter-math.ts and reuse ceilSecs/TICKS_PER_SEC from stun-secs.ts.
