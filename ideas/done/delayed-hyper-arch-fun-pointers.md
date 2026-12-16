---
status: done
added: 2026-12-15
sim: no
priority: low
---

# Delayed hyper pointers in ARCHITECTURE and FUN-DESIGN

Goal: short "dark, when DELAYED_HYPER_ENABLED" pointers to docs/design/delayed-hyper.md in docs/ARCHITECTURE.md (arcadeSuper line) and docs/FUN-DESIGN.md (2.5, 2.31).

Files: docs/ARCHITECTURE.md, docs/FUN-DESIGN.md.

Test: vitest repo project.

Acceptance: three pointers added; flag name verified in src/core/data/arcade-delayed-hyper.ts.
