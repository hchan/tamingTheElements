---
status: done
priority: low
added: 2026-12-08
---
# swapSeconds non-finite input
Goal: swapSeconds treats NaN/Infinity as 0 and clamps at 0 (like stun-secs), so the swap line never reads "NaNs".
