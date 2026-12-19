---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# Doc anchors and code cites guards

Widen tests/repo/doc-anchors.test.ts to the file set links.test.ts scans, and add tests/repo/code-doc-cites.test.ts
(every `FUN-DESIGN 2.N` cite matches a heading; every docs/.claude/ideas `.md` path in src or tools comments exists).

Closed 2026-12-19: shipped in 731782bf9
