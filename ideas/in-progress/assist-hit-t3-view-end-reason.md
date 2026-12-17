---
status: in-progress
added: 2026-12-17
priority: low
sim: no
size: S
---

# Assist hit T3: view and observation show end reason `hit`

T3 of [assist-hittable](../in-progress/assist-hittable.md): the view and observation layers should show the assist end reason `hit` (`AssistEnd.hit`) now that T2 ends an assist when the assistant is struck. Also decide the Steal Health edge case from the T2 report: a swing blocked by a translucent caster (legacy bug) can now go on to hit the assistant (harmless, but record it in docs/legacy/KNOWN-BUGS.md if kept).

## Progress

- 2026-12-17: no view or observation layer maps the end reason (observation is phase based and already correct after a hit). Added `assistEndName` / `ASSIST_END_NAMES` (src/core/agents/observation-assist.ts, exhaustive over AssistEnd incl. hit) with a test, and fixed the stale `assistEnded` cue note in arcade-cues.ts. Steal Health translucent-caster edge: not recorded in KNOWN-BUGS (no it.fails test; harmless).
