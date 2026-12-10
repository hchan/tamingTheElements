---
status: done
priority: low
added: 2026-12-10
---

# Lavax clash-immune shot, dark slice

`LAVAX_CLASH_IMMUNE_ENABLED = false` and `LAVAX_CLASH_OWNER = 'lavax'` in src/core/data/arcade.ts. Flag on, a Lavax shot wins clashes against other races (optional trailing arg on `arcadeClashSystem` in clash.ts). Flag off: state hash unchanged, no SIM bump. Tests: 2 in clash.test.ts. Parent (stays open: balance pass, go-live flip): [lavax-clash-immune-shot](../brainstorm/lavax-clash-immune-shot.md).
