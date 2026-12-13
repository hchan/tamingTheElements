---
status: done
added: 2026-12-13
priority: medium
---

# idea-move-stale rejects unknown flags

`tools/ci/idea-move-stale.ts` read only `--commit` and `--dry-run` through `argv.includes`, so a typo such as `--dryrun` was ignored and the
script moved idea files for real instead of previewing. It now rejects any unknown argument or stray positional with exit 2 and a usage line,
and `--help` prints the usage and exits 0. Test: `tests/repo/idea-move-stale-args.test.ts`.
