---
status: done
added: 2026-11-27
---

# ESLint ignores tools/, so tool changes are never linted

- Goal: Builders' changes under tools/ get linted, or the gap is documented.
- Next step: Check the ignores in eslint.config; try enabling a tools/ block with relaxed rules, count the findings; if too many, add a baseline/grandfather list or document the gap in docs/TESTING.md and lint-targets.ts.
- Files likely touched: eslint.config.*, tools/ci/lint-targets.ts, docs/TESTING.md, possibly many tools/** fixes
- Size: M
- Sim-blocked: no
- Shared files: eslint.config.*, package.json (lint script)

- Status: done
- Shipped: tools/**/*.{ts,mts,mjs,cjs} is now linted (untyped, relaxed rules block in eslint.config.js); 28 findings fixed; docs/TESTING.md and lint-targets.ts note it.
