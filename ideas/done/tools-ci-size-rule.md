---
status: done
added: 2026-12-16
sim: no
priority: medium
---

# 500-line size rule for tools/ci

tests/repo/file-size.test.ts now also checks tools/ci/*.ts against the same LIMIT/SLACK and the grandfather list in tools/ci/size-grandfather.json. After the pool-check split no tools/ci file is over 500, so fileLines stays empty.
