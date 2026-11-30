---
status: done
added: 2026-11-30
---

# PC gate tick: say why a stale-sha job is not resubmitted

`pc:gate status` showed pending d13b09 on d99d2dc while main had moved on; `pc:gate tick` printed only "still running". Measured in code: `decide` already supersedes a pending job on a non-main sha after SUPERSEDE_PENDING_MS (30 min) and the tick cancels it when still queued; a job already executing is left to finish on purpose (never cancel running work; 60 min hard limit). So the gap was the wording: a job under 30 min old, or executing, on a stale sha looked like a bug. Fix: the tick names the stale sha and the rule. No freeze or exit-code change.
