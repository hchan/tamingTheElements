---
status: done
priority: low
added: 2026-11-29
---

# GPU job server: confirm PC install, retire the old queue script

Remainder of the shipped idea ideas/done/gpu-job-server.md. The repo side, the `gpu:*` client, the rule and the blocking hook are in main, and the nightly and pc:gate jobs use the queue. Not verifiable from the repo:

- Confirm the PC side install (pueue, `~/tte-jobs`, tokens, selftest) and the live smoke are complete (owner or coordinator; no ssh from a builder).
- After about a week of GPU-lane use, delete `tools/assets/roster24-art/run-queue.sh` (still in the tree) and make `gpu-queue.py` reachable only through the server.
- Later: a `cpu` group for measure routes in tools/ci/offload-routes.json.

## Progress

- 2026-12-01: `cpu` group added to the five measure routes in tools/ci/offload-routes.json (data only, no machine choice changed); tests/repo/offload-routes.test.ts pins it. Still open: PC install confirmation, deleting run-queue.sh.
