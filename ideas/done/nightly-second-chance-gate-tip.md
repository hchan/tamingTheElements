---
status: done
added: 2026-11-30
---

# Nightly push second chance gated an old green sha instead of the tip (follow-up of nightly-gate-origin-scoped-push-block)

## Problem

`pushLastGreen` passed the newest green full-run sha (396f450, 2070 commits behind main) to `pushCleanNight`, which ran `gate:commit` on that
tree; it predates test-side fixes, so it tested something the push would not contain.

## Fix

`pickPushSha` (tools/ci/nightly-push.ts, pure) chooses the sha to gate and push. For the second chance (`pushCleanNight(..., true)`) it is main's
tip whenever the tested sha is an ancestor of main and origin/main fast-forwards to the tip; the existing "tested already in origin/main" tip
fallback is unchanged. A normal clean night still pushes exactly its tested sha. Nothing else about pushing changed.

## Test

tests/repo/nightly-second-chance-gate-tip.test.ts (fails without the change: old green sha chosen).
