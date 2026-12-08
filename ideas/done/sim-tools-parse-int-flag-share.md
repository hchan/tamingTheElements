---
status: done
added: 2026-12-08
sim: no
size: S
---

# Share parseIntFlag across tools/sim probes

range-probe.ts, round-pacing.ts and stun-lock.ts each carried an identical `parseIntFlag(flag, raw, def, min, max)`.
Move it to `tools/sim/cli-flags.ts`, test it, leave stalemate-probe.ts (different argument order) alone. No src/core change.
