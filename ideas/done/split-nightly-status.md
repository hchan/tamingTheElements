---
status: done
added: 2026-12-02
sim: no
size: S
---

# Split tools/ci/nightly-status.ts

## Problem

`tools/ci/nightly-status.ts` is 469 lines, past the owner's keep-files-small rule. It mixes the status model and collect logic with pure label, verdict and brief-line helpers.

## Proposed fix

Move the pure helpers (ageText, staleRedNote, precheck rerun lines, makeTouchedSince, briefLine, prepReasonLines, originAgeText, verdictLine) into `tools/ci/nightly-status-lines.ts` with structural parameter types, and re-export them from nightly-status.ts so every import and the `nightly:status` output stay identical.

## Test

`tests/repo/nightly-status-lines.test.ts` covers the moved helpers branch by branch; existing nightly-status tests pass unchanged; `nightly:status` output before and after is identical apart from timestamps.
