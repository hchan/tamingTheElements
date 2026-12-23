---
status: done
added: 2026-12-21
size: S
priority: medium
sim: no
class: chore
---

# Classify nightly reds pause-menu.spec.ts:39 and perf.spec.ts:53

Left over from e2e-load-flakes-stress-1221: both short-lane jobs exited 95 (PC queue 3600 s, cancelled) while the full lane ran. Rerun each 5 times on the PC with `--retries 0` when no full e2e is running; record a load-flake note or a known-red entry in tools/ci/known-red.json, or file a bug idea with a failing test if a run fails alone.

Acceptance: each spec has a verdict (load flake / real) quoting its `e2e ran on:` line.

## Outcome

- pause-menu.spec.ts:39 (Restart starts the fight again): load flake. 5 of 5 passed, `--repeat-each 5 --retries 0`, idle PC. e2e ran on: PC (queue job raw-20261223-041927-short-063c8c, short lane, sha 6e0a1ea) -> exit 0
- perf.spec.ts:53 (stepped battle frame time): load flake. 5 of 5 passed, same flags, idle PC. e2e ran on: PC (queue job raw-20261223-042107-short-37520c, short lane, sha c0ef571) -> exit 0
- Notes added to both tools/ci/known-red.json entries. Router note: a `:LINE` suffix gives exit 98; use `-g <title>`.
