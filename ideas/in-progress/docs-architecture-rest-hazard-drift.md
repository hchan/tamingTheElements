---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# ARCHITECTURE/DETERMINISM rest heal and hazard warning drift

Docs said the Arcade rest heal is "1% of max HP every 10 ticks" / `maxHp * 10 / 1000`; code is `REST_HEAL_PM = 3` (0.3%) since SIM_VERSION 22. ARCHITECTURE.md also said hazards warn "1 s"; the earth rockfall warns `HAZARD_EARTH_WARN_TICKS` = 100 ticks (2 s). Docs fixed; test: `tests/repo/architecture-rest-hazard-doc.test.ts`.
