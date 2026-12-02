---
status: done
added: 2026-12-01
source: coordinator
---

# e2e router: ran-on sha vs worktree HEAD

Problem: builders reported `e2e ran on: PC ... sha 7626a6f/1d3ae61/66ac048` while their worktree HEAD was 2d88847/87a47b8, and the router warned it tested another sha. f7ffecb7a added ` = snapshot of HEAD <sha7>` to the line (`ranOnTail`, tools/ci/e2e-run-sha.ts).

Verified on main a7c9ef4b9:

- (a) Snapshot tree: `snapshotHead` (tools/ci/e2e-route.ts) names HEAD only when `treeOf(ran) === HEAD^{tree}`, so a snapshot with uncommitted changes (different tree) is NOT called a snapshot: it gets the WARN and exit 99. The snapshot tag therefore means "identical tree to HEAD". OK.
- (b) With a same-tree snapshot the line names HEAD (`= snapshot of HEAD <7>`). OK.
- (c) Green is gated: `shaGate` turns a green exit into 99 when `badSha` (warnHead, note.shaMismatch, unknown sha). Gaps found: (1) when the job ran the requested sha but it was not HEAD or a same-tree snapshot, the line had no marker at all (only the stderr WARN above it); (2) `writeE2eResult` took `runSha` from `info.shaMismatch` only, so that case recorded `runSha = HEAD` in `.scratch/e2e-result.json`, and `appendE2eRed` credited a red to HEAD although another sha was tested.

Fix: `headMismatchTag` in the ran-on line (`[MISMATCH: tested X, HEAD is Y; NOT proof for HEAD]`), `RunInfo.badRanSha` so the result file and red inbox name the tested sha. Tests in tests/repo/e2e-route-worktree-head.test.ts.

Not touched (other builder): builder:result.
