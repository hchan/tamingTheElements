---
status: done
added: 2026-12-01
sim: no
size: S
---

# commit-pipeline: show a corrupt push/fix status file

`pushLine` in tools/ci/commit-pipeline.ts returned undefined for unparseable JSON and main filtered it out, so a corrupt nightly-push-status.json or nightly-fix-status.json vanished from the report. Show an `UNREADABLE nightly-<src>-status.json` footer line and an `unreadable` field in `--json`; a missing file stays silent. Test: tests/repo/commit-pipeline.test.ts.
