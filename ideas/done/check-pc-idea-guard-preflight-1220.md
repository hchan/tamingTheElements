---
status: done
added: 2026-12-20
priority: high
class: process
---
# check:pc runs the idea front-matter guards locally first (check-pc-idea-guard-preflight-1220)

On 2026-12-20, three branches (e2e-30min-integ, T7b and the T2 idea) each spent a full PC check:pc run (about 20 min, measured
1331 s for one) only to fail on an ideas/ front-matter guard: a missing `status: done` or `added:` line, or an idea left in in-progress.
Those guards take seconds on the Mac.

Fix: before submitting to the PC, `check:pc` (tools/ci) runs the ideas guards locally (tests/repo/ideas*.test.ts,
docs-claims-batch-10-1218.test.ts, done-bug-ideas-name-a-test.test.ts) and also tests/repo/e2e-page-errors.test.ts when
tests/e2e changed, and refuses to submit on a red, printing the first failure.

Test: a repo test that a branch with an ideas/done file lacking `status: done` makes the preflight exit non-zero without a PC submit
(stub the submit).

## Outcome

Shipped: `check:pc` runs `tools/ci/check-pc-preflight.ts` (ideas guards, docs-claims, done-bug ideas, e2e-page-errors when tests/e2e changed) before submitting, and exits 1 with `check:pc preflight FAILED: <first failing test>` without a PC submit. Test: `tests/repo/check-pc-preflight.test.ts`.
