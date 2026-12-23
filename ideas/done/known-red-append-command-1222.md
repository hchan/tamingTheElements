---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: process
---

# One command to append a known-red entry

Adding a load-flake entry to tools/ci/known-red.json is a hand edit (file, titleIncludes, firstSeen, idea, note, status, tier). Add `pnpm known-red:add <spec> --title <substr> --idea <path> --note <text> [--tier P2]` that validates the spec and title against the newest nightly failures and writes the entry. Test in tests/repo.

## Outcome

`pnpm known-red:add` (tools/ci/known-red-add.ts) validates spec, idea, duplicate and newest-nightly failure (`--force-unseen` skips the last) and appends an open entry. Test: tests/repo/known-red-add.test.ts.
