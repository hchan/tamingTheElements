---
status: done
size: S
added: 2026-11-30
---
# Split the long functions in src/game/fx/defence-view.ts

One slice of [long-fn-splits-redo-on-main.md](../brainstorm/long-fn-splits-redo-on-main.md). Split every function over the long-function limit in src/game/fx/defence-view.ts into small helpers (behaviour unchanged), then remove the file from `longFunctionFiles` in tools/ci/size-grandfather.json. Tests: existing tests for the file plus size-check.test.ts and file-size.test.ts. Files: src/game/fx/defence-view.ts, tools/ci/size-grandfather.json (edit only your own entry). No src/core. No laptop gates.

Done: merged in commit 286e85de8 (long function split, grandfather entry dropped).
