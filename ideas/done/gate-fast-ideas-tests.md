---
status: done
added: 2026-12-08
sim: no
priority: medium
---

# gate:fast must run every ideas and docs-link pin test

Three builder branches today changed only ideas/ files (a bad `status: brainstorm`, `brainstorm/` links left after moving ideas to done) and merged with red tests/repo idea tests.

Cause (read from tools/ci/gate-fast.ts and tools/ci/gate-docs-only.ts): a diff of only ideas/ and markdown takes the docs-only path, which runs `DOCS_ONLY_TESTS` by name. That list lacked `docs-ideas-links`, `docs-idea-paths`, `ideas-folders`, `ideas-no-done-twin`, `ideas-no-repeated-lines`, `ideas-no-todo-body` and `known-red-ideas-exist`. The normal path (any file outside src/) runs the whole repo project, so it was fine; its by-name `IDEAS_TESTS` held only two tests.

Fix: one table `IDEAS_PIN_TESTS` in gate-docs-only.ts used by both paths, and a test in tests/repo that fails when a tests/repo file named `ideas-*` or `docs-idea*` (tree-reading pin) is missing from it.
