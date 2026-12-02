---
status: in-progress
added: 2026-12-02
---

# docs-ideas-links test covers every ideas folder

## Problem

`tests/repo/docs-ideas-links.test.ts` hard-codes three folders (brainstorm, in-progress, done). `ideas/` also has `epics/` (and could gain others, such as an archive). References to those are checked only by `tests/repo/links.test.ts`, and only by file name, so a wrong folder passes. A reference to an `ideas/<folder>/` that does not exist is not flagged at all.

## Proposed fix

Derive the folder list from the real `ideas/` subdirectories (`git ls-files ideas`), plus the three documented stage folders. Match any `ideas/<folder>/<slug>.md` reference and flag it when the file is missing or the folder does not exist. Fix any real broken links this reveals.

## Test

The pure function `deadIdeaRefs` on sample text: a ref into `ideas/epics/` with a wrong folder, and a ref to a nonexistent folder, must be reported (fails without the change).
