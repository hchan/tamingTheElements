---
status: done
added: 2026-11-30
---
# gate:fast prints the PC job's log tail on exit 1

Seen 2026-11-30: a docs-only builder's gate:fast PC job exited 1 and the builder's log held only "exit 1" plus ELIFECYCLE, so the cause was unknown.

Goal: when the PC job fails, gate:fast fetches and prints the last 40 lines of the job log (via the job server commands only, no host or token in output). Test with a stubbed failed job.
