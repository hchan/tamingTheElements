---
status: done
added: 2026-12-01
sim: no
size: S
---

# Fresh coordinator session daily

## Problem

Owner ask 2026-12-01: be more token efficient. Compaction summaries in the long-lived coordinator session re-inject big skill bodies, and every later turn pays for them again. Invoking big skills inside the coordinator makes it worse.

## Proposed fix

Start a fresh coordinator session once a day (document the steps in `docs/OPTIMISTIC-CI.md` or the coordinator rules: state lives in files, so a new session reads `coord:show` and resumes) and add a rule to avoid invoking big skills in the coordinator; delegate them to builders or planners.

## Test

A repo test that the doc section exists and names the daily restart and the skill rule (grep-style, like other docs pins).
