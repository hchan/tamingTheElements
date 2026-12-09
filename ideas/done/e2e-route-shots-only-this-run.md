---
status: done
added: 2026-12-01
sim: no
size: S
---

# e2e router copies back only this job's screenshots

Problem: `SHOT_DIR=... pnpm e2e -- <spec>` on the PC copied 233 screenshots from other specs and runs into SHOT_DIR, because the PC `.scratch/pc-shots` accumulates across runs. A reviewer may view a stale screenshot and pass a visual fix wrongly.

Fix: each job writes to `.scratch/pc-shots/<job id>` (`pcShotDir`) and only that subdir is fetched and copied; the router prints `shots: N copied from job <id>` and a WARN line when SHOT_DIR is set and zero shots came back.

Test: tests/repo/e2e-route-shots.test.ts (stale shots from another job are not copied); fails without the change.
