---
status: done
added: 2026-11-30
---

# gate:fast skips the cpu slot for docs-only diffs

A branch whose diff vs the merge-base touches only `ideas/**` and markdown (docs/**, root *.md) waited up to 30 min for a cpu-slot
(`TTE_CPU_SLOTS` stays 2) although it needs no heavy check. `tools/ci/gate-docs-only.ts` decides (pure `isDocsOnly`), `cpu-slot.ts`
runs such a `gate-fast.ts` without a slot and prints the reason, and `gate-fast.ts` then runs only the ideas links/queue/shipped/stale,
REPO-MAP and links repo tests. Any src, tests, tools, .claude or package.json path keeps the slot (mutation check in
`tests/repo/gate-docs-only.test.ts`). `TTE_CPU_SLOT_NO_DOCS_ONLY=1` disables it.
