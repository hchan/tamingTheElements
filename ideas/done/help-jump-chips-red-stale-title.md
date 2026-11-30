---
status: done
added: 2026-11-29
---

# Nightly red "Help at 1280x720 ... five chips in one row" was a stale title

The nightly red named the old spec title ("five chips"). Commit 074ee2726 already changed the spec to six chips (Moves added a sixth) and tightened the page-link pill padding at 521-900 px. On main 5a60d3158 `tests/e2e/help-controls.spec.ts` passes 6 of 6, including "...then six chips in one row". No src change needed. The old-titled record in `tools/ci/known-red.json` or nightly status, if any, can be dropped.

e2e ran on: PC (job 20261129-071058-short-83736b, short lane) -> exit 0
