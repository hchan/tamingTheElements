---
status: done
added: 2026-12-13
priority: medium
---

# Flake and pipeline scripts reject unknown flags

`tools/ci/nightly-flake.ts` only checked `argv[0] === 'run'` and then `argv.includes('--dry-run')`, so `run --dry-runn` started the real flake hunt
(which has a hard-stop kill). `commit-pipeline.ts` and `e2e-nightly-set.ts` ignored unknown flags such as `--jsno`.

Done: all three now exit 2 with a usage line on any argument outside their documented set (`run [--dry-run]`; `[--n N | --n=N] [--json]`;
`important|rest [--json]`). Test: `tests/repo/flake-pipeline-args.test.ts`.
