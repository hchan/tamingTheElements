---
name: list-table-of-commit-pipeline
description: Show one table, one row per commit, joining the PC gate result, the nightly e2e result and whether it was pushed. Use when the owner asks why a commit was or was not pushed.
---

# list-table-of-commit-pipeline

Read-only. Always answer in TABLE form (the owner requires it). Run from the main checkout. N defaults to 24 (use the number the owner gives).

## Procedure

1. Run `corepack pnpm -s pipeline:table --n N --json` (omit `--n` for the default 24). Flags that exist: `--n <count>` and `--json`. Without `--json` the command prints its own text table and footer.
2. Output one table, newest commit first:

   | # | commit | pc gate | nightly e2e | failed | flaky | pushed | behind main | blocker |
   | ---: | --- | --- | --- | ---: | ---: | --- | ---: | --- |

   - commit: short sha plus subject.
   - pc gate: `pass`, `red` or the recorded verdict from the run ledger; `(mac)` is appended only for a Mac row; `-` when no gate run.
   - nightly e2e: the nightly state for that sha, `-` when it was never a nightly sha.
   - pushed: `yes` when the sha is an ancestor of origin/main.
   - blocker: first blocker of the newest push or fix status that names the sha, empty otherwise.
3. Under the table, two lines from the report: origin/main sha and age (`originMain`, `originMainAgeH`) and the newest push status line (`newestPush`).

Never edit files, commit or push. Do not print URLs or hosts.
