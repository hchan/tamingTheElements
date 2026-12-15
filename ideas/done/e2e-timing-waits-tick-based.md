---
status: done
added: 2026-12-15
priority: low
---

# e2e timing waits: tick based

Scope: wall-clock use in tests/e2e/arcade-rounds.spec.ts and tests/e2e/idle-motif.spec.ts.

Finding (no code change): both uses are the intent. The arcade intro test measures real wall time of the banner
(annotation only, no assertion). idle-motif samples a pose driven by the wall-clock animation clock
(`applyIdleMotif(..., ms, ...)` in src/game/views/idle-motif.ts, period 1.4-3.2 s), so a tick or frame count
would not cover a motif period under SwiftShader. Left unchanged.
