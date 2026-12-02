---
status: done
added: 2026-12-02
---

# Ratchet: done ideas must not keep bare TODO sections

## Problem

Many ideas/done files still hold a bare `TODO` line in Problem, Proposed fix or Test (for example ideas/done/slo-fail-closed.md has 3), so done work has no record of what it fixed. Nothing stops new ones.

## Proposed fix

Fill the TODO sections where the merge commit makes the text obvious. Add tests/repo/idea-bodies.test.ts with an explicit ALLOWLIST of files not yet filled, so the offending set can only shrink.

## Test

tests/repo/idea-bodies.test.ts: lines in ideas/done/*.md that are exactly `TODO` come only from allowlisted files; slo-fail-closed.md is not among them.
