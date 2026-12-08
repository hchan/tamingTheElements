---
status: done
added: 2026-11-29
---

# Nightly precheck feeds the 02:00 fixer

Cause: on 2026-11-28 and 2026-11-29 the 23:00 `gate:commit` precheck failed but only a bare "failed" line survived, and the fix step then died with "claude failed (exit 1)" recording nothing, so nobody learned which test was red.

Done: `nightly-precheck.ts` parses failing names (vitest FAIL lines, tsc error files, max 20) into `nightly-precheck.json`; `describePrecheck` (nightly:status) lists them; `buildPrompt` carries them as "also red at this commit"; a claude failure with a red precheck is `needs-human` with the names in the blocker. Test: `tests/repo/nightly-fix-claude-failure.test.ts`.

Left: the fixer still cannot edit `tests/repo` or `src/core` nor re-run vitest itself, so a red unit gate stays a human task; the names only tell the human where to look.
