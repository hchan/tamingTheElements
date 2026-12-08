---
status: done
added: 2026-11-30
---

# Launch pacing: at most two builders per tick, none within 5 minutes of a launch

2026-11-30: four builders launched within minutes at load1 20 took load1 to 67 (startup install, typecheck, vitest). Add to `pool:check --claim`: refuse (new exit code) when another claim is under 5 minutes old and when more than two claims were made in the current 10-minute window; the Stop hook's "launch N in one message" must respect it. Test: claims at t0, t0+1 min refused; t0+6 min allowed. Sim: no.
Note: with a 5 min gap and a 10 min window the two-claims rule is only reachable by clock skew; it stays as a guard if the gap constant is lowered.
