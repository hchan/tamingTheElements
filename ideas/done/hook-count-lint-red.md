---
status: done
added: 2026-11-29
---

# hook-count test lint red

`tests/repo/hook-count.test.ts` line 15 interpolated a number in a template literal, which `restrict-template-expressions` rejects (red on main, found by a `gate:commit` run).

Progress: wrapped the interpolation in `String(MAX_HOOKS)`. eslint, the test and typecheck pass.
