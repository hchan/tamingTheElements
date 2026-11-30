---
name: progress-of-ideas-getting-done-and-merges
description: Show a table of merges and ideas moved to done per hour (default last 10 hours), plus idea-folder counts. Use when the owner asks for progress, throughput, or "table of merges and ideas done".
---

# progress-of-ideas-getting-done-and-merges

Read-only. Always answer in TABLE form (the owner requires it). Run from the main checkout. Hours default to 10 (use the number the owner gives).

## Procedure

1. Merges per hour (local time):
   `git log main --since='N hours ago' --merges --format='%ad' --date=format:'%H:00' | sort | uniq -c`
   Count only merge commits (`Merge <what> (<WP id>)`); non-merge commits are listed separately if asked.
2. Ideas done per hour: files added under `ideas/done/` per hour:
   `git log main --since='N hours ago' --diff-filter=A --name-only --format='@%ad' --date=format:'%H:00' -- ideas/done`
   Group by the `@HH:00` marker. A single hour with a bulk move (dozens of files) is a housekeeping move, not shipping: flag it with `*` and say so under the table.
3. Current folder counts: `ls ideas/brainstorm ideas/in-progress ideas/done | wc -l` per folder.
4. Output one table, one row per hour, newest first, then a totals row:

   | Hour | Merges | Ideas done | Note |
   | --- | ---: | ---: | --- |

   Then a second small table: brainstorm / in-progress / done counts now.
5. End with at most two lines: the busiest hour and anything stale (in-progress ideas with no commits for 6+ hours go back to brainstorm; report, do not move unless asked).

Never edit files, commit or push. Do not print URLs or hosts.
