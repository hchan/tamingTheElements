---
status: done
added: 2026-11-30
sim: no
size: S
---

# idea-move-rewrites-inbound-links

## Goal

`pnpm idea:move` rewrites links to the moved idea in other ideas files, so `tests/repo/ideas-links.test.ts` never goes red after a move (cause: followups-1130f left a dangling link).

## Files

The idea:move script under tools/ideas (or wherever it lives), plus a test.

## Acceptance

A test moves an idea that other ideas link to and asserts those links point at the new folder. `gate:fast` green.

## Outcome

Already implemented by idea-move-to-done-repoints-links (`planMove` in tools/ci/idea-move.ts rewrites inbound links in all ideas files). Added a done/brainstorm round-trip test in tests/repo/idea-move.test.ts. A dangling link from followups-1130f most likely came from a hand `git mv` rather than `pnpm idea:move`.
