---
status: done
added: 2026-11-30
sim: no
size: S
---

# Refill claims wait through exit-19 pacing by default

Problem: the Stop hook's refill text and `pool:check --claim` return exit 19 (launch pacing) and the coordinator must retry by hand; `--wait` exists but is not the default in the refill path.

Change: the refill text in `.claude/hooks/stop-agent-pool.sh` tells the coordinator to use `--claim --wait`, and `--claim` retries through exit-19 pacing by default (opt out with `--no-wait`), bounded by the printed minutes. Acceptance: a test that exit 19 is retried once the pacing window passes.
