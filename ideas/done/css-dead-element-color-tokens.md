---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# Remove dead element color tokens

goal: `--color-fire/-water/-earth/-air` were declared in `src/ui/styles/main/01-base.css` but never read by any `var()` or TS; remove them and the tests pinning them, and guard against new unused custom properties.

files: src/ui/styles/main/01-base.css, tests/repo/menu-css-contrast.test.ts, tests/repo/ui-contrast.test.ts, tests/repo/css-source.test.ts, tests/repo/css-custom-props-used.test.ts

test: tests/repo/css-custom-props-used.test.ts fails when an unread `--name:` is declared in src css.

acceptance: the four tokens are gone, repo tests, eslint and typecheck pass.
