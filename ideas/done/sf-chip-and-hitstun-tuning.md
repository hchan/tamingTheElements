---
status: done
added: 2026-11-12
---

# Hit stun, blockstun and chip tuning

Source of the idea: Street Fighter II / Marvel vs Capcom. Make hitstun and blockstun per move, so frame advantage exists and combos have strict-versus-loose links. Expose a debug frame-data overlay. Check against the existing guard and chip rules (FUN-DESIGN 2.8).

## Progress

- 2026-11-29: blocked, not implemented. Per-move hitstun/blockstun and chip tuning change `src/core` combat data and rules, which moves goldens and balance baselines. No sim briefs while the night is NOT PUSHED. A view-only debug frame-data overlay depends on that per-move data existing first, so it is deferred too. Re-pick after the next pushed night, as an Opus-planned sim slice.
