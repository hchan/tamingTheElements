---
status: done
added: 2026-12-08
sim: no
size: M
---
# ci-changed-files-shared

files: new tools/ci/changed-files.ts; check-builder, check-pc, check-quick, guards-for-files, gate-fast (parseBase only); tests/repo/changed-files.test.ts.
goal: one -z changedFiles and one parseBase(argv, def) shared by the check tools, so non-ASCII paths are not C-quoted.
