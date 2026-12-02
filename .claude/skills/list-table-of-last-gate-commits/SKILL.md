---
name: list-table-of-last-gate-commits
description: Show a table of the last gate commits (green and failed) with start and finish times. Use when the owner asks for the last green gate commits, the last N greens and their times.
---

# list-table-of-last-gate-commits

Read-only. Always answer in TABLE form (the owner requires it). Run from the main checkout. N defaults to 24 (use the number the owner gives).

## Procedure

1. Run `corepack pnpm -s pc:greens --n N --json` (omit `--n` for the default 24). Flags that exist: `--n <count>`, `--json`, `--all` (include Mac rows; by default only PC rows are listed; only PC greens count for `newestGreen`) and `--greens-only` (old behaviour: passes only). By default EVERY gate run is listed, including red, cancelled and not-run ones: reds must be listed, never dropped. In the JSON use `runs` (all verdicts); `greens` holds passes only. Without `--json` the command prints its own text table and a footer.
2. Output one table, newest run first, times in local time:

   | # | verdict | commit | started (local) | completed (local) | duration | machine | behind main | nightly used | fail detail |
   | ---: | --- | --- | --- | --- | --- | --- | ---: | --- | --- |

   - verdict: pass, red, cancelled or not-run (`pass` = ledger `ok`).
   - fail detail: failing stage and failed count when recorded (e.g. `unit 3 failed`), else blank.
   - commit: short sha plus subject.
   - machine: PC or Mac (from the ledger). Without `--all` every row is PC; Mac rows appear only with `--all`.
   - behind main: commits between that sha and main (`?` when unknown).
   - nightly used: `yes` for the sha the nightly e2e used, else blank.
   - A start time marked `~` is approximate (taken from the run id); keep the `~` and say so.
3. Under the table, two lines from the report: missed daytime hours (`missedHours`) and the newest green age (`newestAgeH`, hours). When `missedHours` is null (the report also carries a `missedUnknown` string: the log of main could not be read), print `missed daytime hours: UNKNOWN (RED: <missedUnknown>)` and treat it as a red, never as 0.
4. Add one line: the nightly e2e targets only the newest PC green younger than 6 h (`newestGreen` counts PC rows only, even with `--all`; see the cadence section in `docs/OPTIMISTIC-CI.md` and `tools/ci/nightly-target.ts`), so a stale newest green means a stale nightly target.

Never edit files, commit or push. Do not print URLs or hosts.
