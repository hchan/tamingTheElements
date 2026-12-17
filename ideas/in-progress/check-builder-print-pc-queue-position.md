---
status: in-progress
added: 2026-12-17
priority: low
---

# check:builder and pnpm e2e print the PC queue position

Builders end their turn on "e2e queued" with no way for the coordinator to see progress; one hit the 1200 s wait cap (exit 95, tour-e2e-flake-1217). Print the queue position and holder on submit, and write it to a status file in the worktree `.scratch/` so a tick can read it.

**Acceptance:** after a submit the worktree has `.scratch/pc-queue-status.json` with position and holder; test covers the writer.

**Progress:** 2026-12-17 builder: tools/ci/pc-queue-status.ts writes .scratch/pc-queue-status.json and prints one line after submit (runQueued); test tests/repo/pc-queue-status.test.ts.

**Progress:** 2026-12-17 builder: tools/ci/pc-queue-status.ts writes .scratch/pc-queue-status.json and prints one line after submit (runQueued); test tests/repo/pc-queue-status.test.ts.
