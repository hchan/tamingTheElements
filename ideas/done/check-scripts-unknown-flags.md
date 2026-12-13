---
status: done
added: 2026-12-13
priority: medium
---

# check scripts reject unknown flags

base-check, check-builder, check-pc, check-quick and clean-tree-test ignored typo flags, and a trailing `--base` silently fell back to main.
Done: shared `rejectUnknownFlags` / `usageExit` in `tools/ci/flag-arg.ts`; each script exits 2 with a usage line on an unknown flag or a
valueless `--base`; check-quick takes no flags. Four entries removed from `tests/repo/fixtures/argv-unknown-flag.json`. Test:
`tests/repo/check-scripts-flags.test.ts`.
