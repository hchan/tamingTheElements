---
status: done
added: 2026-12-11
priority: medium
---

# e2e router re-attaches to an old job and tests a stale snapshot sha (exit 99)

Observed 2026-12-11 (measurement): `pnpm e2e -- tests/e2e/board-contest-card.spec.ts` run twice on merged main 613afd527. Both runs printed `e2e tested sha 80174aa but the worktree HEAD is 613afd5` and `exit 99`, with no Playwright JSON report. The second run reported the same queue job id as the first (raw-20261211-210957-short-16d71e), 2 minutes later, so it looks like the router re-attached to the earlier job instead of submitting a fresh one (hypothesis). 80174aa is the router's own `tte-remote snapshot` commit.

Wanted: a fresh submit per invocation (or a clear refusal), and the exit-99 line printing the snapshot's base sha so a mismatch can be read at a glance. Test: a router unit test that two submits for different HEADs never share a job id.

Acceptance: re-running the spec after a new merge tests the new HEAD.

Result 2026-12-11: the router never reuses an id itself: `newId` (tools/ci/e2e-route-remote.ts:118) is random per call, `runQueued` calls it per invocation (:373) and the snapshot commit message embeds the id (tools/ci/pc-snapshot.ts:120), so each submit is a new id and a new snapshot sha. The re-attach is the job server's dedupe: `jobKey` (tools/ci/pc-job.ts, key written to job.sh as `# tte-key`) hashes `spec.tree`, and `find_dup`/`join_dup` (tools/gpu-queue/ctl.py:773, :791) answer a same-key submit with the existing job's id (`coalesced` while queued/running, `reused` after a green run). Different HEAD trees give different keys and cannot share an id; the observed pair ran the SAME HEAD (same tree), so the shared id was the server's tree dedupe, and the 99 came from the reused job's snapshot sha (80174aa) not being proven to be the same tree locally (report() treeOf check). Tests: tests/repo/e2e-route-fresh-job-id.test.ts (fresh id per invocation; jobKey differs per tree, matches per tree) pin this. The exit-99 WARN and the `[MISMATCH ...]` tag now print `(snapshot base <parent7>)` (tools/ci/e2e-run-sha.ts, `Deps.parentOf`), tested in tests/repo/e2e-route-worktree-head.test.ts. Not changed: the server's same-tree reuse (deliberate, pc-load-t5); a reused job whose snapshot commit is unreadable locally still exits 99 (conservative).
