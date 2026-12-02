---
status: in-progress
added: 2026-12-02
---

# Pin launchd plist template references to real files and scripts

## Problem

The `tools/ci/launchd/*.plist.tmpl` templates (and the `Job.script` values in `tools/ci/nightly-install.ts` that fill their `{{SCRIPT}}`) name tools files and pnpm scripts. If one is renamed or moved, the launchd job fails silently every interval. No test in `tests/repo` checks that the referenced files exist (`nightly-install.test.ts` only checks the script string appears in the rendered plist).

## Proposed fix

Add `tests/repo/plist-tmpl-script-refs.test.ts` with a pure extractor: for each template, collect `{{REPO}}/...` paths and `pnpm <script>` names from the ProgramArguments strings; follow one level into shell wrappers named there. Assert each file exists and each script is in package.json; also assert each installer Job script exists. Failures print `tmpl:line` and the missing ref.

## Test

The new test itself; proven to bite by pointing the extractor at a scratch copy with a renamed ref.
