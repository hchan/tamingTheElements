---
status: done
priority: low
added: 2026-12-08
---
# FakeClock.advance rejects negative/NaN

Goal: advance() throws RangeError on negative or NaN so the clock cannot rewind or be poisoned.
