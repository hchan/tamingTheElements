---
status: done
added: 2026-12-01
---

# builder:result free-text gate skip reason

## Problem
A builder that skipped a gate could only record the fixed label `skipped`; `--skip-reason` was optional and defaulted to "reason not given",
so the coordinator could not tell "merge:queue runs gate:fast" from "gate:fast queued behind slot for 20 min".

## Proposed fix
`tools/ci/builder-result.ts` takes `--reason <text>` (`--skip-reason` still works). The reason is stored in the gate line
(`gate: skipped (<reason>) | exit N`), newlines collapsed, trimmed to 200 chars. It is required with `--gate skipped`: empty means exit 2 with the usage message.
Passed and failed results are unchanged.

## Test
`tests/repo/builder-result-file.test.ts`: reason recorded and printed by the CLI, skip without reason exits 2, long reason truncated to 200 chars.
