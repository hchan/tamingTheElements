---
status: done
sim: no
size: S
added: 2026-12-08
---

# Repo test: every lint suppression carries a reason

lint-suppression-audit gave each eslint-disable and ts directive in src and tools a reason. Pin it with tests/repo/lint-suppression-reason.test.ts
(tracked .ts files under src/ and tools/; short explicit allow-list for frozen files).
