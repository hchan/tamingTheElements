---
status: done
added: 2026-12-02
sim: no
size: S
---
# e2e red inbox: an unreadable Playwright report is skipped silently

## Problem

`failingFiles` in `tools/ci/e2e-red-inbox.ts:39-55` loops over the report files; the `catch` at `:50` swallows a read or JSON parse error
(`/* unreadable report: try the next one */`). The only caller is `appendE2eRed` (`:58-78`, reached from `writeE2eResult` in the router), which
writes the row with `files: []` at `:69`. A row with no files looks identical whether the run had no parseable reds or every report was
corrupt, and nothing is printed. No other caller reports it (`grep failingFiles` finds none).

## Proposed fix

When a report cannot be read or parsed, write one stderr line naming the path and the error. When reports were found and every one was
unreadable, set `unreadable: <count>` on the inbox row so it is distinguishable from "no reds". The router's exit code is not changed
(the helper must never alter it, see the file header), so an exit-code route does not fit; a row field does.

## Test

`tests/repo/e2e-red-inbox.test.ts`: one corrupt report warns on stderr; all reports corrupt gives `files: []` plus `unreadable: 1`, while a
report with no failures has no `unreadable` field; a valid report row is unchanged.
