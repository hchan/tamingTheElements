---
status: done
added: 2026-12-13
priority: medium
---

# live-match drops -h and stray positional args, then runs against the live relay

`tools/live-match.ts` only looked at `--` tokens, so `-h` or a typo like `resume` ran the default scenario against the live relay.

Done: `classifyArgv` in `tools/live-match-args.ts` runs first in `main`: `--help`/`-h` prints usage and exits 0, any non-`--flag` token exits 2. Test: `tests/repo/live-match-args.test.ts` (pure, no relay).
