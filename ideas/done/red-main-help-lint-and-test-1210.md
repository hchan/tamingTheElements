---
status: done
added: 2026-12-10
priority: high
---

# Red main 2026-12-10: help lint and no-dom-imports test

PC gate run raw-20261210-190712-unit-1642f4 failed two stages.

1. lint: `src/ui/screens/help.dom.test.ts:200` had `li.textContent?.includes(...)`; `Element.textContent` is a `string` in the DOM lib types, so
   `@typescript-eslint/no-unnecessary-condition` fired. Dropped the `?.`.
2. test: `tests/repo/no-dom-imports-in-tests.test.ts` flagged `tests/repo/element-gems-doc.test.ts` importing `src/game/app/gem-powerups`
   (not in SAFE). Real, deterministic regression, not a flake. `gem-powerups.ts` is pure data (imports only `views/pose-math`, documented
   no Phaser/DOM, and a type from `@core`), so it was added to SAFE. No golden touched.

The guard test itself is the test that failed without the fix (red before, green after).
