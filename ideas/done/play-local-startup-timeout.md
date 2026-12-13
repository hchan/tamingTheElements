---
slug: play-local-startup-timeout
status: done
added: 2026-12-13
priority: low
---

# play-local.sh reports "up" for a server that never answered HTTP

The poll loop ignored a timeout and then accepted any listener on the port. Fixed: a flag is set when curl succeeds; otherwise the log tail goes to stderr and the script exits 1 with no "up:" line. `PLAY_LOCAL_POLLS` and `PLAY_LOCAL_LOG` override the poll count and log path (used by tests/repo/play-local-timeout.test.ts).
