---
status: done
added: 2026-12-02
---

# fullRunIncomplete compares an important-set run with the pre-fix nightly

## Problem

`fullRunIncomplete` (tools/ci/nightly-fix-logic-judge.ts) says "N specs ran, the pre-fix nightly had M" when the confirming run has fewer tests than the pre-fix nightly. The confirming run now covers only the important set (nightly-fix-important-set), so if the pre-fix nightly was a full suite it reports incomplete and blocks the push (needs-human). Fine only once the nightly itself runs the important set.

## Proposed fix

Make the baseline count only the tests in the files the confirming run covered (pass the spec list into fullRunIncomplete), or skip the count check when the set differs. Test: a pre-fix result with extra files outside the set is not incomplete.
