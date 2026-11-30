---
status: done
added: 2026-11-30
---

# merge:queue validates changed JSON ledgers

A hand edit left `tools/ci/owed-reruns.json` invalid (trailing comma) on main; the cheap check (typecheck, depcruise, eslint) never parses JSON. Make `merge:queue` JSON.parse every changed `tools/ci/*.json` and `tests/fixtures/**/*.json` file after the merge and refuse (reset to the pre-merge sha, exit 10) with a message naming the file and the parse error. Pure function `invalidJsonFiles` in `tools/ci/merge-queue-pure.ts`, tested in `tests/repo/merge-queue-validate-json.test.ts`.
