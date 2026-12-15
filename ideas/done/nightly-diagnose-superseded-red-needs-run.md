---
status: done
added: 2026-12-15
sim: no
size: S
priority: high
---

# nightly:diagnose names the action for superseded PC-gate reds

When every blocker is an open PC gate red that a later green gate already contains, nightly:diagnose (exit 20) asked for a builder. It now marks each such blocker SUPERSEDED and prints "run nightly:submit on main at/after <green sha>" instead. Extends dropSupersededRedBlockers (new supersedingGreen in tools/ci/nightly-pc-gate.ts).
