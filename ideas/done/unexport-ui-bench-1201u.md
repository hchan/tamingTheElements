---
status: done
added: 2026-12-01
---

# Unexport single-file names in src/ui

## Problem

Exports in src/ui/tester (bench-panel.ts, install.ts, panel-options.ts, panel.ts) were not imported by any other file, which widens the public surface of src/ui/tester for nothing.

## Proposed fix

Drop the `export` keyword from the unused names in src/ui/tester (bench-panel.ts, install.ts, panel-options.ts, panel.ts).

## Test

No test added; typecheck, lint and the existing tests cover the change.

Done: unexported BenchRowView, TesterUiDeps, PanelDeps, OptionCtx in src/ui/tester (only used in their own files; typecheck clean).
