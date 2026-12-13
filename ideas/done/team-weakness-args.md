---
status: done
added: 2026-12-13
priority: medium
---

# team-weakness scripts: validate arguments

`tools/sim/team-weakness/timeline.mts` and `trace.mts` used unchecked `Number(...)` on seed, tick range, seeds and level, and did not
check A and B. Missing arguments or a bad number gave NaN or an undefined character id and an unclear failure or empty output.
Now both validate with `parseIntArg`, check A and B against `CHARACTERS`, and exit 2 with a usage line.
Test: `tests/repo/team-weakness-args.test.ts`.
