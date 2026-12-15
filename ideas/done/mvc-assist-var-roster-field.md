---
status: done
added: 2026-12-15
sim: no (type and format only; old replays encode byte-identical)
blocked-by: mvc-assist-var-data
priority: medium
Owner-gated: no
---

# Assist roster and replay field (S4)

Plan: FUN-DESIGN 2.31b (parent idea `mvc-variable-assist`). Hash-neutral, no SIM_VERSION bump.

Optional `assist?: 0|1|2` per roster member in the Roster type and ReplayHeader setup (precedent: `lifePm`), validated against the hero's variant count.

files: `src/core/sim/match.ts` (type only), `src/core/replay/format.ts`, `src/core/replay/validate.ts` (+ tests).
acceptance: old fixtures encode byte-identical; out-of-range variant rejected; header round trip.
