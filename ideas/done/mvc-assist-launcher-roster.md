---
status: done
added: 2026-12-15
sim: no
blocked-by: mvc-assist-var-data, mvc-assist-var-roster-field
priority: medium
Owner-gated: no
---

# Game passes the picked assist to the roster (S13)

Plan: FUN-DESIGN 2.31b (parent idea `mvc-variable-assist`). Hash-neutral, no SIM_VERSION bump.

Carry the picked variant into `Roster.assist`; the AI pick comes from `seedSfc32(seed, 'assist.pick')` (Easy alpha). Inert while `ASSIST_ENABLED` is false.

files: `src/game/app/arcade-pick.ts`, `arcade-setup.ts` (+ tests).
acceptance: pick deterministic from the seed; nothing set while disabled.
