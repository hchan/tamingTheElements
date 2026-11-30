---
status: done
added: 2026-11-30
sim: no
size: S
priority: low
---

# Nightly push job always writes a reason, even on early exit

Problem: when the 02:00 push job exits early, tte-gate/nightly-push-status.json may lack a cause, so a missed push is hard to diagnose next morning.
Change: every exit path (trap on EXIT) writes pushed:false plus a one-line reason; test each early-exit branch.
Files: the nightly push job script, the status writer, a test.
