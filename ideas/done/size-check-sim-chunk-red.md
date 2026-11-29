---
status: done
added: 2026-11-28
priority: high
sim: no
size: S
---

# size-check-sim-chunk-red

**Goal:** `pnpm size:check` red on main: "index.html references the sim chunk", "entry statically imports the sim chunk".

**Cause:** bb565a9a0 (Merge Help per-hero move notes, tutorial-and-help) added help-hero-moves.ts, which imports `ability-lessons.ts`; that file imported values from `@core/index` (full barrel, includes the sim), so the Help screen in the menu entry dragged the sim chunk in.

**Shipped:** ability-lessons.ts imports from `@core/menu-index` (all three names are exported there); `tests/repo/menu-index.test.ts` pins that ability-lessons, help-hero-moves and help-moves take no value import from `@core/index` (fails without the fix). Build plus size:check green.
