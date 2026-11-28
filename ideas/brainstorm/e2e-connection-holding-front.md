---
status: idea
added: 2026-11-18
---

# A connection-holding front for the e2e preview port

A tiny TCP front on the e2e port that holds incoming connections while the preview restarts, so a test inside the restart window waits instead of failing. Only worth building if the supervisor log keeps showing restarts after the health work in [e2e-webserver-health](../done/e2e-webserver-health.md).

## Blocked (2026-11-27, wt-idea-h7): trigger not met, not built
- The idea is only worth building if the supervisor log keeps showing restarts. Measured: 162 `e2e-server*.log` files under `.scratch/` and `.claude/worktrees/` hold exactly one `preview EXITED` line in total (in `.scratch/e2e-server.log`), and the main checkout's log has 0 restarts. No "gave up" lines in the sampled logs (measurement).
- Verifying the fix would need e2e runs on the PC, which this build did not run.
- Next: reopen only if a later nightly run shows `preview EXITED` or restart lines again in the collected logs.
