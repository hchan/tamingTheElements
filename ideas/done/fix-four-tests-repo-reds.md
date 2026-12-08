---
status: done
added: 2026-11-28
---

# Fix four tests/repo reds on main

Size S, Sim-blocked: no.

1. ability-audit.test.ts read `ideas/in-progress/ability-audit.md`; the idea is in `ideas/done/`, so the path is fixed in the test.
2. pose-layer.ts was 507 lines (cap 500): the `declare global` for `__TTE_SHEETS__` moved to pose-layer-types.ts.
3. online-screen.css selector `#menu .menuPage.onlineQuick.onlineLive > h1` reordered to `#menu .onlineQuick.menuPage.onlineLive` (same specificity) so it starts with `#menu .onlineQuick`.
4. test-tiers.json gained chat-screenshot.spec.ts (P2, screenshot) and the tour-hour e2e spec (P1).

Shipped: all four tests pass (2026-11-28); ability-audit test now points at ideas/done and expects status done.
