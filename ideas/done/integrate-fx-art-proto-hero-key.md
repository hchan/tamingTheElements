---
status: done
added: 2026-12-13
priority: medium
---

# integrate-fx-art-proto-hero-key

`HEROES` in `tools/assets/integrate-roster24-fx-art.ts` is a plain object literal, so `HEROES['constructor']`, `'toString'` and `'__proto__'` were truthy: the CLI usage check was skipped and `verify` ran on a non-hero (crash, exit 1 instead of usage exit 2).

Fixed: exported `heroFx(hero)` does an `Object.hasOwn` lookup and is used in `verify` and the CLI. Pinned by `tests/repo/integrate-fx-art-hero-key.test.ts` (failed before the fix: helper missing, CLI exit 1).
