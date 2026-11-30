---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Scout output drops pool:check exit 10/13 slugs before briefing

Scout output must run pool:check per slug and drop exit 10 (already done) and exit 13 (no idea file) before briefs are launched.
Extend scout:check (or the scout step) to do this and print the dropped slugs.
Test: a done slug and a no-idea slug are dropped from the brief list.

Sim: no
