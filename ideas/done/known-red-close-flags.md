---
status: done
added: 2026-12-13
priority: medium
---

# known-red close: validate its flags

`known-red.ts close` ran `--rerun` only when argv[2..4] were all truthy, so a typo (`--rerun-`), a missing sha or extra args were silently ignored and close ran without the rerun. Now `close` takes either no further args or exactly `--rerun <spec> <sha> <iso-time>` with a parseable time; anything else exits 2 with usage.

- files: tools/ci/known-red.ts, tests/repo/known-red-close.test.ts
- test: `close --rerun x` and `close --bogus` exit 2; a valid rerun leaves the exit code alone.
