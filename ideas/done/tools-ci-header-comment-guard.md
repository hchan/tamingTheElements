---
status: done
added: 2026-11-30
---

# tools/ci header comment guard

Of 141 `tools/ci/*.ts` files only `known-red.ts`, `owed-reruns.ts` and `redact.ts` had no comment in their first 3 lines.
Add a one-line header to each (comment-only) and a repo test (`tests/repo/tools-ci-headers.test.ts`) that every `tools/ci/*.ts` has one.
