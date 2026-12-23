---
date: 2026-12-21
report: "nightly:diagnose said \"night is fine\" two nights running while main was 211 ahead and the 05:00 push refused (new reds)"
cause: "origin/main moving at 02:23 (older green sha pushed) was read as \"the night pushed\", hiding the later pushed:false status (idea [nightly-diagnose-new-red-not-pushed-1221](../../ideas/done/nightly-diagnose-new-red-not-pushed-1221.md))"
test: "`tests/repo/nightly-diagnose-new-red-not-pushed.test.ts`"
screenshot: "none"
---

One owner-reported defect; the table in docs/QA-REGRESSIONS.md is generated from these files.
