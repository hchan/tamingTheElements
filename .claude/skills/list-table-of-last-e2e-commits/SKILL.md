---
name: list-table-of-last-e2e-commits
description: Show a table of the last nightly e2e runs with commit, times, state and counts. Use when the owner asks for the last e2e runs, the last N nights and how they ended.
---

# list-table-of-last-e2e-commits

Read-only. Always answer in TABLE form (the owner requires it). Run from the main checkout. N defaults to 24 (use the number the owner gives).

## Procedure

1. Run `corepack pnpm -s e2e:runs --n N --json` (omit `--n` for the default 24). Flags that exist: `--n <count>` and `--json`. Without `--json` the command prints its own text table and footer (plus a `~` legend line when a shown row has an estimated duration).
2. Output one table, newest run first, times in local time:

   | # | commit | started (local) | completed (local) | duration | state | failed | flaky | unrecorded | machine | behind main | pc green |
   | ---: | --- | --- | --- | --- | --- | ---: | ---: | ---: | --- | ---: | --- |

   - commit: short sha plus subject (`?` when unknown).
   - completed and duration: `-` when the run has no finish time.
   - state: `pass`, `red`, `not-run` or whatever the history records.
   - machine: where it ran (`?` when not recorded).
   - behind main: commits between that sha and main (`?` when unknown).
   - pc green: `yes` when the sha is also a green gate run in the run ledger.
3. Under the table, three lines from the report: newest run age in hours (`newestAgeH`), consecutive non-pass nights (`consecutiveNonPass`) and the reason of the newest not-run (`newestNotRunReason`).

Never edit files, commit or push. Do not print URLs or hosts.
