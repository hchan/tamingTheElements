---
status: done
sim: no
size: S
added: 2026-12-08
---

# bake-staged arg parsing export

tools/assets/bake-staged.ts runs process.exit at import time and has no test. Extract `parseBakeStagedArgs` and guard the run behind an import.meta.url check; add tests/repo/bake-staged-args.test.ts.
