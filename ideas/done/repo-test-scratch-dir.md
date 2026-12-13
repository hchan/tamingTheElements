---
status: done
sim: no
size: S
added: 2026-12-08
---
# repo-test-scratch-dir

Add `scratchDir(prefix)` to tests/repo/helpers/scratch-root.ts and use it in the six repo tests that copied
`mkdtempSync(join(scratchRoot(), prefix))` (coord-state also stops assuming `.scratch/` exists).
