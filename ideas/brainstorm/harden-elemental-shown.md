---
status: idea
added: 2026-11-28
---

# Harden elementalShown against inherited keys

`elementalShown('toString')` in `src/game/platform/cleanse-info.ts` looks the name up in a plain-object table, so it returns the inherited `Object.prototype.toString` function instead of the input. Use `Object.hasOwn`, a `Map`, or a null-prototype table, and add a test in `src/game/hud/cleanse-clock.test.ts` for `toString`, `constructor` and `__proto__`.
