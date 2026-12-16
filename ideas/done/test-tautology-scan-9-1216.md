---
status: done
added: 2026-12-16
sim: no
priority: low
---

# Test tautology scan, pass 9

Scope: src/ui/screens dom tests and src/game/{views,fx,hud} tests not in passes 1 to 8. Mostly tight; vacuous `every` guards fixed.

| file | fix |
|---|---|
| src/game/fx/ambient-overlays-view.test.ts | `every destroyed/paused` assert a non-empty emitter list first; resumed emitters also `none paused` |
| src/ui/screens/tour-map.dom.test.ts | finished-tour `every cleared` asserts 2 region rows first |
| src/ui/screens/settings.dom.test.ts | first summary index pinned to first SUMMARY in tab order |

Proved red by mutation: tour-map region id renamed (only the new length check fails). Others are tightenings, not proved red.
