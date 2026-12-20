---
status: done
added: 2026-12-17
priority: low
sim: no
---
# merge-precheck stops warning rc=19 on evidence-only branches

Goal: tools/ci/merge-precheck.ts still warns about the rc=19 idea-in-brainstorm case on branches that merge-queue now accepts (merge-queue-evidence-only.ts isEvidenceOnly). Reuse the helper there.
Test: tests/repo case with an evidence-only change list expects no warning.

## Outcome

precheck() takes an optional `changed` list (main() fills it from `git diff --name-only main...<branch>`) and skips the exit-19 warning when isEvidenceOnly. Test: tests/repo/merge-precheck.test.ts.
