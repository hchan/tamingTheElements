---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# KNOWN-BUGS.md: cited tests and it.fails links

Audit result: no doc drift. All 20 bug rows cite test files that exist, every `it.fails` claim sits in a file that has one,
every `it.fails(` in `src/core` (5 files) is cited (already pinned by `known-bugs-it-fails-cited.test.ts`), and every
`KNOWN-BUG:<slug>` tag in `src/core` names a row. `tests/repo/known-bugs-doc-integrity.test.ts` now pins the remaining
three links, with a planted-broken-entry case. `it.fails` in `tests/repo` is only used by arcade-stale-seeds (its own
residual set) and the ai-hard-stalemate note; they are not legacy bugs.

Closed 2026-12-19: shipped in 5e5741395
