---
status: done
added: 2026-12-01
---

# ai-duel args strict parse

## Problem

tools/sim/ai-duel.ts parsed `--ai-level`, `--seeds` and `--team-size` with `Number(...)`, so `abc` (NaN), `0`, `-1`, `1e2` and `0x2` ran silently with nonsense values.

## Proposed fix

Pure `parseDuelArgs` in tools/sim/ai-duel-args.ts: digit-only integers, seeds >= 1, ai-level 1..5 (the documented range; `arcadeLevel` maps all numbers), team-size 1|2. A bad value throws `DuelArgsError` naming the arg; the CLI prints it plus usage and exits 2.

## Test

tests/repo/ai-duel-args.test.ts: abc, empty, 0, -1, 1e2, 0x2, 1.5, ' 2', out-of-range level and team-size, plus valid values.

Done: 2026-12-01.
