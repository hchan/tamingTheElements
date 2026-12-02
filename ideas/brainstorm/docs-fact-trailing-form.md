---
status: idea
added: 2026-12-02
sim: no
size: S
blocked-by: online-protocol-fact-files
---

# Check the trailing file.ts [fact] form in docs

## Problem

`tests/repo/docs-fact-basenames.test.ts` (branch online-protocol-fact-files) only checks the leading form of a fact tag with a backticked file name. `docs/ONLINE-PROTOCOL.md` lines about 186-189 also write the trailing form (a backticked file name followed by the fact tag), which no test verifies, so a stale basename there goes unnoticed.

## Proposed fix

Extend the test regex to also match a backticked basename directly followed by the fact tag, and require each such basename to exist in the tree, as for the leading form. Fix any stale names it finds.

## Test

Add a case to docs-fact-basenames.test.ts: a temporary doc line with a missing trailing-form basename fails the checker; the real docs pass.
