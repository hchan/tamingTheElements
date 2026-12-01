---
status: done
added: 2026-12-01
---

# fun-noise accepts NaN blocks and any team size

## Problem

`--blocks abc` gave NaN rows, `--team-size 5` was cast unchecked, `--ai-level -1` passed.

## Proposed fix

`parseFunNoiseArgs` in tools/ci/fun-noise-pure.ts: digit-only positive ints, team size 1/2/3, ai level 1..5; throws a usage error naming the flag.

## Test

tests/repo/fun-noise-pure.test.ts.

Done: 2026-12-01, strict parser used by fun-noise.ts.
