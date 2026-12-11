---
status: done
priority: low
added: 2026-12-08
---

# cpu-slot-settles SIGTERM flake

Make the "SIGTERM while queued: exits 143" case deterministic by signalling the wrapper directly (no tsx parent).

Result: the flake did not reproduce before (20/20 under load); the test now spawns `node --import tsx` directly and reports code and signal.
