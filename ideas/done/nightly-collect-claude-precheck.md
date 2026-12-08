---
status: done
added: 2026-11-29
---

# Nightly collect: run the claude pre-checks before the fix loop

Follow-up of ideas/done/nightly-fix-claude-failed-exit-1.md (the part not built there). The 02:00 `collect-and-fix` job now runs `nightly-claude-check.ts` (the claude auth check under a launchd-like env) before collect, and `pnpm nightly:fix --dry-run` after collect and before the fix loop. A failure of either is printed as `nightly:precheck <step>: FAILED <one line>` in the collect log and added to the `nightly-fix-status.json` blockers as `precheck: <step> failed: <line>` (redacted; a fresh `needs-human` status is written when the loop wrote none). A failed pre-step never stops the job. On a night with no new reds (clean push path) the claude-check result is logged only.
Files: tools/ci/nightly-collect-precheck.ts (new), tools/ci/nightly-fix.ts (calls it in collect-and-fix), tests/repo/nightly-collect-claude-precheck.test.ts. No launchd or plist change (the existing 02:00 job already runs collect-and-fix). Sim: no.

## Done 2026-11-29

Built as above. Test: a failing claude-check or dry run lands in the blockers (fails on the old code), ordering of the calls, secret redaction.
