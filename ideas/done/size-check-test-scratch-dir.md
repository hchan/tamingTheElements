---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# size-check test writes fixtures into the real ~/claudetmp

tests/repo/size-check.test.ts uses mkdtempSync under homedir()/claudetmp and never cleans up. Use scratchDir from tests/repo/helpers/scratch-root.ts.
