---
status: done
class: process
added: 2026-12-19
priority: medium
---

# Visual changes carry real-game screenshot evidence

Source: the owner (2026-12-19): "you need better QA". CLAUDE.md already says "Visual work: check it with real-game screenshots before calling it done", but nothing enforces it; builders mark visual ideas done on unit tests alone.

Add `class: visual` to the idea front matter, and a repo test: a `class: visual` idea in `ideas/done/` must name a screenshot path (under `docs/qa/` or the nightly artefacts) in its Outcome. Add the same line to the builder brief template. Reviewers get one extra check: open the screenshot.

acceptance: a done `class: visual` idea without a screenshot path fails the test. files: a tests/repo test, ideas README, the brief template.

## Outcome

Added tests/repo/ideas-visual-evidence.test.ts (injectable `visualEvidenceProblem`, in-memory fixtures), documented `class: visual` in ideas/README.md and the wp-implementer brief. No existing done idea is class: visual, so none needed fixing. No screenshot: process change only.
