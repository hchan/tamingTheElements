---
status: done
added: 2026-11-30
---

# Test that docs only cite real pnpm scripts

New `tests/repo/docs-pnpm-scripts.test.ts`: every `pnpm <name>` or `pnpm -s <name>` in README.md, CLAUDE.md, docs/**/*.md and .claude/rules/*.md must be a package.json script or a pnpm builtin, so renaming a script without updating docs fails. Handles the `gpu:submit|status|...` shorthand and prose such as `pnpm version`.
