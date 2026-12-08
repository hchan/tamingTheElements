---
status: done
added: 2026-11-28
---

# nightly-fix-land unused `df`

ESLint flagged the unused `df` destructured from `probeMergeTree` in `tools/ci/nightly-fix-land.ts`. The diff failure is already
turned into `extra` inside `probeMergeTree`, so the caller never needed `df`. Removed it from the destructuring; behaviour unchanged.
