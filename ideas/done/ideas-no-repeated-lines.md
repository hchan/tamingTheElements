---
status: done
added: 2026-12-01
sim: no
size: S
parent: ideas-union-repeats-edited-lines
---
# Guard: no idea file repeats a long line 3 or more times
Guard half of ideas-union-repeats-edited-lines. hourly-pc-gate-and-e2e-comms once reached 50 copies of one line from merge unions. tests/repo/ideas-no-repeated-lines.test.ts flags any non-table line over 60 characters that appears 3 or more times in one file under ideas/.
