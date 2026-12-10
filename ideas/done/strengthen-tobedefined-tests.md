---
status: done
added: 2026-12-08
sim: no
size: S
---

# Strengthen toBeDefined/toBeTruthy tests

Replace weak `toBeDefined()`/`toBeTruthy()` assertions in src/game and src/ui tests with the actual value. Max 8 files, product code untouched.

Done: floor-rim.test.ts (4 asserts now check tint and alpha), lobby-state.test.ts (3 hosted checks now check code or expiresMs), prefs.test.ts (readOsPrefs(undefined) equals the defaults).
Skipped as unclear or loop-style: quarrak-fx and snag-lash (opaque draw-spec objects), the rest of the grep list (existence checks in tables).
