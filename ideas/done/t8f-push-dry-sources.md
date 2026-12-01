---
status: done
added: 2026-12-01
Sim: no
---

# T8 F: push dry run sources

`tools/ci/nightly-push-dry.ts`: copies `runs.jsonl` into the dry dir, adds `--source legacy|ledger|compare` (legacy sets TTE_PUSH_READ_LEGACY=1 in the deps env copy only; compare clears it; `ledger` has no ledger-only decision in the push code, so it runs as compare) and `--compare-sources` (one quiet dry run per source, one pick line each, `push source disagree` when they differ). `dryPushArgs` guard unchanged. Tests: tests/repo/nightly-push-dry-sources.test.ts. docs/OPTIMISTIC-CI.md has no mention of nightly-push-dry flags, so no doc edit.
