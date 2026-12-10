---
status: done
added: 2026-12-02
sim: no
size: S
---

# red-triage overlapScore: the paths branch is redundant

## Problem

`overlapScore` in tools/ci/red-triage.ts:31-35 matches a suspect file when `paths.includes(norm(f))` or `stems.includes(stem(f))`. The stem compare already strips line suffixes, so any file the `paths` branch matches is also matched by the stem branch. The extra `failing.map(stripLine)` and the `||` clause are dead weight and suggest a distinction that does not exist.

## Proposed fix

Drop the `paths` array and the first `||` operand: `return s.files.filter((f) => stems.includes(stem(f))).length;`. Remove `stripLine`/`norm` if nothing else uses them. No behaviour change.

## Test

Pin the score with tests/repo/red-triage-overlap-score.test.ts (pending merge): a failing entry with a `:line` suffix, one without, and a non-overlapping file. It must pass before and after the simplification; also run tests/repo/red-triage.test.ts.

Closed 2026-12-09 (ideas-closeout-2026-12-09): done on main, evidence: ideas/done/red-triage-overlapscore-simplify.md: overlapScore in tools/ci/red-triage.ts matches by stem only, pinned by tests/repo/red-triage-overlap-score.test.ts.
