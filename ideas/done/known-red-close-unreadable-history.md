---
status: done
added: 2026-12-01
source: scout-c4-refill2
---

# known-red close: unreadable or corrupt history must not look green

`known-red close` prints "closed 0" when nightly-history.jsonl exists but cannot be read, or when every line is corrupt (`greenRunsFromHistory` skips them), so stale known-reds look current. Print `known-red: history unreadable` or `N corrupt history line(s)` and exit 1 when the file exists but cannot be read. Does not touch known-red.json (claimed).

- files: tools/ci/known-red.ts, tests/repo/known-red-close.test.ts
- test: `greenRunsFromHistory` reports a corrupt count of 2 for ["{x", "", valid]. main() with an unreadable history exits 1. Fails today.
- acceptance: corrupt or unreadable history is reported. Valid history is unchanged.
