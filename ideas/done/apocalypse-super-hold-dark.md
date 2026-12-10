---
status: done
priority: low
added: 2026-12-08
---

# Apocalypse Super-hold input, dark (apocalypse-super-hold-dark)

`APOCALYPSE_HOLD_ENABLED = false` and `APOCALYPSE_HOLD_TICKS = 30` in src/core/sim/systems/arcade/apocalypse.ts. With the flag on, inside the Apocalypse window with a full meter, a Super press starts nothing; the Apocalypse fires once the raw command still holds Super and `pressAge(super) >= 30` (the 31st held tick, age counts from 0). Release before that is a no-op; the press expires with the 8-tick buffer, which the check does not read. No new ArcadeT slot, no SIM bump, goldens unchanged. Test: src/core/sim/systems/arcade/apocalypse-hold.test.ts. AI hold behaviour and the flip stay out of scope.
