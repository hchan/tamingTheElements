---
status: done
added: 2026-11-30
sim: no
size: S
---

# Docs cite idea files by stale backtick path

docs/FUN-DESIGN.md, docs/PARITY.md and docs/TESTING.md cite `ideas/brainstorm/<slug>.md` paths for ideas that have since moved to `ideas/done/`. Repoint them and add tests/repo/docs-idea-paths.test.ts, which scans docs/**/*.md for backtick idea paths and asserts the files exist.
