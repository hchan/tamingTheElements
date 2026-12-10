---
status: done
priority: low
added: 2026-12-08
---

# balance:compare --tolerance accepts empty and hex values

`--tolerance ""` became 0 (`Number('') === 0`) and `0x1` was accepted, so balance:compare ran with zero tolerance.
Fix: exported pure `parseTolerance(raw)` in tools/sim/balance.ts requiring a decimal; bad value exits 2.
