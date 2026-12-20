---
status: done
class: process
added: 2026-12-19
priority: high
---

# Every owner-reported bug gets a failing-first test and a ledger row

Source: the owner (2026-12-19): "you need better QA". Two reports the same evening (hotbar key numbers not in order, Abyssor and Umbrel facing the wrong way) were not caught by any gate.

Add `docs/QA-REGRESSIONS.md`: one row per owner-reported defect (date, report text, cause, the test that now pins it, screenshot path when visual). Rule in CLAUDE.md and the builder brief: a bug report is not "fixed" until a test that fails on the old main exists and the row is added. A repo test checks that every `ideas/done/` file with `class: bug` names a test path in its Outcome.

files: docs/QA-REGRESSIONS.md, CLAUDE.md (one line), a tests/repo test, the builder brief template. acceptance: the test fails on a done bug idea with no test path.

## Outcome
- `docs/QA-REGRESSIONS.md` seeded with the three 2026-12-19 rows; one-line rule in CLAUDE.md and `.claude/agents/wp-implementer.md`; `tests/repo/done-bug-ideas-name-a-test.test.ts` fails a done `class: bug` idea (added on or after 2026-12-19) whose Outcome names no test or spec path, proven on synthetic fixtures.
