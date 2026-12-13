---
status: idea
added: 2026-12-12
priority: low
---

# ai-summary-flag-args

Verified by running the tool today (scout 7).

- **Files:** tools/sim/ai-variety-summary.ts, tests/repo/ai-variety-summary.test.ts
- **Goal:** `ai:summary --help`, `--bogus` and `--seeds` are taken as folder names, print missing for every file and exit 0. Arguments starting with -- go to usage: --help exits 0, anything else exits 2. Also exit 2 when a folder does not exist.
- **Test:** spawn with --bogus: status 2, no '== --bogus' line in the output; --help prints usage with status 0.
- **Acceptance:** the test fails before the change and passes after; existing tests for the tool stay green; no src/core edits.
