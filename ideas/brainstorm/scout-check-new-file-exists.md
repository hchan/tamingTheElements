---
status: idea
added: 2026-12-12
priority: medium
---

# scout:check: flag a "(new)" file that already exists, and a test path no vitest project runs

Tool, non-sim, size S. Files: `tools/ci/scout-brief-check.ts`, `tests/repo/scout-new-file-exists.test.ts` (new). Not frozen (the freeze covers merge-queue*, nightly-push*, pool-check*, gate.ts).

Why (builder-process-gaps-1212 item 5 and today's scout 2): scout 2 briefed `board-split-flash.ts` and `hard-spread.ts` as `(new)` files that were already on main, and scout 1 proposed `tools/**/*.test.ts`, which no vitest project includes. `scout:check` only checks that an `already-done-check:` line is present, not that it is true.

What: in `scout-brief-check.ts` add soft WARNs (exit code unchanged): (1) a `files:` entry marked `(new)` whose path exists in the working tree; (2) a `test:` or `files:` path matching `*.test.ts` that is outside `src/` and `tests/{repo,lint,sim}/`. Keep the check pure (inject an `exists` function) so the test needs no real repo.

test: unit test with an injected `exists`: a `(new)` path that exists warns, one that does not stays quiet, a `tools/x.test.ts` path warns, `tests/repo/x.test.ts` does not; existing `scout-already-done-check.test.ts` stays green.
acceptance: gate:fast green; WARN text names the slug and the path.
