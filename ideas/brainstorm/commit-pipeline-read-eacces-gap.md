---
status: idea
added: 2026-12-02
sim: no
size: S
---

# commit-pipeline: an unreadable status file looks the same as a missing one

## Problem

In `tools/ci/commit-pipeline.ts:152`, `const read = (f) => { try { return readFileSync(join(dir, f), 'utf8'); } catch { return ''; } }` turns every read error (EACCES, EISDIR when a directory sits where the file should be, EIO) into `''`, the same value as a missing file. It feeds `nightly-push-status.json` and `nightly-fix-status.json` (line 153) and `nightly-history.jsonl` (line 154). A file the tool cannot read therefore shows no `UNREADABLE` line and no history, so the status is silently incomplete. Only corrupt JSON is named today (`tableText`, line 138: `UNREADABLE nightly-... (corrupt, not shown above)`; see `ideas/done/commit-pipeline-corrupt-push-status-visible.md`). Same silent-gap family as `ideas/done/slo-check-unreadable-inputs.md` and `ideas/done/pool-queue-depth-unreadable-not-zero.md`.

## Proposed fix

Make `read` return `{ text, unreadable }`: ENOENT gives `''` (a missing file is normal before the first run); any other error code marks the file name unreadable. Add the names to the report (`rep.unreadable` already exists for the push files; extend it to carry `nightly-history.jsonl`) and print `UNREADABLE <file> (<code>)` in `tableText` and the `--json` output.

## Test

In the commit-pipeline test, create the tte-gate dir with a directory named `nightly-history.jsonl` (and one named `nightly-push-status.json`) in place of the files, call `main(...)` with the temp repo as cwd, and assert the report names both as UNREADABLE; also assert an absent file is not named. Fails without the change because `read` returns `''` for both.
