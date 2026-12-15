---
status: done
added: 2026-12-15
priority: low
---

# Name it.fails files in KNOWN-BUGS

The vines-stacking and garrison-max-size-unenforced rows now cite their test files, and tests/repo/known-bugs-it-fails-cited.test.ts
asserts every src/core file containing `it.fails(` is cited by path in docs/legacy/KNOWN-BUGS.md.
