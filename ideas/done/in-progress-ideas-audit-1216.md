---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Audit in-progress and old brainstorm ideas against main (in-progress-ideas-audit-1216)

`ideas/in-progress/` is empty, so the 20 oldest `ideas/brainstorm/*.md` by `added:` were audited
(the earlier audit, brainstorm-stale-idea-audit-1216, found none landed).
Method: `git log main --grep=<slug>`, then each file's Remaining/Progress lines against src flags.

Moved: none. Kept: all 20 (each has a landed dark slice, but the live flip, SIM_VERSION bump or retune is still open).

| Idea | Result | Evidence |
|---|---|---|
| archon-freeze-heal-remove | kept | trimmed, Remaining line accurate |
| archon-magic-resource | kept (sim, medium) | no commit; design only |
| archon-special-piece-behaviours | kept | slices B, C dark; flags off |
| mvc-assists-and-tag | kept (sim) | blocked-by FUN-DESIGN |
| mvc-dash-roll-cancel | kept (sim) | roll-cross shipped dark |
| mvc-snapback | kept (sim) | dark data slice only |
| mvc-team-meter-and-dhc | kept (sim) | design only |
| mvc-variable-assist | kept (sim) | dark bit-17 call only |
| mvc-variable-counter | kept (sim) | dark data slice only |
| summon-temporary-minions | kept | moth go-live NO-GO |
| action-bar-rethink-hero-kits | kept | kit slices remain |
| signature-slot3-cyclonius | kept | only flag flip left, held by sim hold |
| signature-slot3-echo | kept | chime retune NO-GO, flip open |
| signature-slot3-lavax | kept | only flag flip left |
| signature-slot3-rokcore | kept | flip and Help flag open |
| signature-slot3-treenoc | kept | flip and lingers memory open |
| hot-dot-abilities | kept | retunes NO-GO, flags off |
| wispera-fearful-lightning | kept | WISPERA_STORM_ENABLED still false |
| game-modes-survival-daily-ladder | kept (sim) | owner approval needed |
| roster24-ability-icons-fx-weather-art | kept | blocked on final roster art |
