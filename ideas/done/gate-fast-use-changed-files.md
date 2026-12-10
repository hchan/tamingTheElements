---
status: done
added: 2026-12-08
sim: no
size: S
---

# gate-fast uses the shared changedFiles

tools/ci/gate-fast.ts still ran its own newline-split `git diff` (C-quotes non-ASCII paths). Replace it with `changedFiles` from tools/ci/changed-files.ts (NUL-separated). Do not touch tools/ci/gate.ts. Tests: existing gate-fast tests stay green; tests/repo/changed-files.test.ts already covers non-ASCII paths.
