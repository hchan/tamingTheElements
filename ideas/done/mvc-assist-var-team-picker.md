---
status: done
added: 2026-12-15
sim: no
blocked-by: mvc-assist-var-data
priority: medium
Owner-gated: no
---

# Assist variant picker at team select (S3)

Plan: FUN-DESIGN 2.31b (parent idea `mvc-variable-assist`). Hash-neutral, no SIM_VERSION bump.

Show the alpha/beta/gamma label and cycle it with left/right on the team stack chip. Still hidden while `ASSIST_ENABLED` is false. No Classic/Arcade words.

files: `src/ui/screens/assist-label.ts`, `team-stack.ts`, `roster-render.ts` (+ dom tests).
acceptance: label, cycle and aria tests pass; chip hidden while disabled.
