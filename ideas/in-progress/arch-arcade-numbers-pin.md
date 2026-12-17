---
status: in-progress
added: 2026-12-17
priority: low
size: S
sim: no
---

# Pin ARCHITECTURE.md Arcade numbers to the constants

docs/ARCHITECTURE.md (about lines 138-164) states numbers for dash, charge, run, weather, clash meter, tag cooldown and
tag invulnerability. All match `src/core/data/arcade.ts` today; `tests/repo/arch-arcade-numbers-doc.test.ts` now checks each
phrase against the constants. Pin only: no doc or src/core edit. The hazard warning and rest heal claims are left to another
builder.
