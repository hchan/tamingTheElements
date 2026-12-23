---
status: in-progress
added: 2026-12-23
size: S
priority: high
sim: no
class: process
---

# check:pc precheck for stale e2e srcTests

Goal: two e2e-trim builders (ko-fx-shot, own-element-fx) changed a spec's test count; their `check:pc` PC runs went red at `tests/repo/builder-result-file.test.ts:46` because the stale `srcTests` in `tools/ci/e2e-durations.json` makes the `builder-result.ts` CLI exit 1. The fix was `corepack pnpm e2e:durations -- --sync-src --write`; each 6-minute PC run was wasted.

Plan: before `check:pc` submits, run the existing `staleSrcTests` and `missingSpecs` (tools/ci/e2e-durations.ts) in check mode, no write, on the changed `tests/e2e/*.spec.ts`; on a mismatch print one line naming the spec and the fix command and exit 84 without submitting.
