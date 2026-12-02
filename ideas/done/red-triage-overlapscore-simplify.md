---
status: done
added: 2026-12-02
sim: no
size: S
---

# red-triage overlapScore: drop the redundant paths branch

## Problem

`overlapScore` in tools/ci/red-triage.ts matches a suspect file when `paths.includes(norm(f))` or `stems.includes(stem(f))`. The stem of a file equals the stem of its own path, so the paths branch never matches anything the stem branch misses; it is dead weight and suggests a distinction that does not exist.

## Proposed fix

Remove `paths` and keep only the stem comparison (or, if exact-path precision is wanted, make the path match score higher than a stem match and say so in the doc comment). Keep `stripLine` use for the failing side.

## Test

Existing red-triage tests must stay green with identical rankings; add a case where the failing entry is `a/x.test.ts:12` and the suspect touches `b/x.ts` and `a/x.test.ts`, asserting the score under the chosen weighting so the simplification cannot silently change ranking.
