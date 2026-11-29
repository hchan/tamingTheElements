---
status: brainstorm
added: 2026-11-29
---

# Split roster-view hero info helpers

sim: no | size: small | blocked-by: none

Move lifeCache, heroLife, raceLabel, shortName (src/ui/screens/roster-view.ts l.16-49) into NEW src/ui/screens/roster-hero-info.ts and re-export from roster-view so importers are untouched. Tests: size clamps, cache hit, raceLabel format, shortName unknown id -> id.
