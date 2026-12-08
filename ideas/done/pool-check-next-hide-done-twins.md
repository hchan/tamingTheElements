---
status: done
added: 2026-11-29
---

# Pool check next hides ideas that have a done twin

## Goal

`pnpm pool:check --next` still lists brainstorm ideas that already have a file of the same slug in `ideas/done/` (seen: hurl-rock-fx-not-visible, training-dom-tests-red-on-main, verify-arcade-pan-scrollx-minus-320). Hide them (or print them marked `[done twin]` below the list) so scouts and the coordinator do not launch finished work.

## Files

- `tools/ci/pool-check.ts`, `tools/ci/pool-check-next.ts` (only if the listing lives there)
- `tests/repo/pool-check.test.ts`

## Acceptance

- A test with a brainstorm file and a done file of the same slug shows the idea is absent from `--next` output (or marked).
- `--next` output for real main no longer contains the three slugs above.
- `pool:check <slug>` still exits 10 for them.

Done: merged on main as e580ded90 Merge Merge pool:check --next hides done twins (pool-check-next-hide-done-twins).
