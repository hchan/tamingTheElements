---
status: done
added: 2026-12-16
sim: no
priority: high
---
# Fix depcruise layering in probe tests

Cause: a probe builder placed src/ui imports in src/game/input/input-ui-2-mutation-probes.test.ts (src/game must not import src/ui), and typecheck-only merge checks do not run depcruise, so main went red.

Fix: split the file. key-map and local-two cases stay under src/game/input; titles, pick-model and garrison-model cases moved to src/ui/screens/screens-2-mutation-probes.test.ts. No case dropped (9 tests total).
