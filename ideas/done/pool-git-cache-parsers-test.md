---
status: done
added: 2026-12-01
---

# Pin the pool git cache argv parsers

## Problem
`parseGrepLog` and `parseSinceLog` in tools/ci/pool-git-cache.ts decide which git argv shapes the pool cache answers from one cached log. A loosened check would answer a different git call (a pathspec with magic, a wrong arg count) with wrong cached data. No test names either function.

## Proposed fix
Add tests/repo/pool-git-cache-parsers.test.ts pinning the accepted and the rejected shapes. No behaviour change.

## Test
parseGrepLog: accepts `log --oneline -5 --grep=x main`; rejects last arg not main, unknown flag, second `--grep=`. parseSinceLog: accepts the 7-arg shape; rejects wrong count, path with `*` or `:`, since without `--since=`. Mutation: drop the `args.length !== 7` check and the wrong-count case fails.
