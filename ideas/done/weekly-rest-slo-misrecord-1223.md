---
status: done
added: 2026-12-23
priority: high
class: bug
---
# Weekly rest SLO shows "submit did not run: router exit 124" although the job was submitted

`slo:check` warns MISSED weekly rest run (not-run, router exit 124) from the 2026-12-20 slot, while the weekly-rest log shows the job was submitted. Find the writer of that record and why it outranks a successful submit; fix it, keep real misses warning.

## Outcome

Root cause: the rest job was submitted and ran, then the 7 h wall-clock cap killed it (exit 124, no JSON report); the collector recorded not-run with the rawId, and `restFinding` in tools/ci/slo-logic.ts worded every rest not-run as "submit did not run". The status file now feeds its rawId to the finding, which says "submitted as <id> but the PC job did not finish"; a real never-submitted record keeps the old wording and still warns. Test: `tests/repo/slo-logic.test.ts` (fails on old main). The real cap overrun is filed as weekly-rest-tier-exceeds-7h-cap-1223.
