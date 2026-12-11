---
status: done
priority: low
added: 2026-12-09
---

# Scouts and red-fix briefs check "already done" first

Two builders on 2026-12-09 launched on briefs whose goal was already on main: e2e-red-inbox-row-title (the `titles` field and summary display were committed earlier) and arcade-tag-picker-red-fix (fixed by a28556fb4 before the builder started). Smooth-movement was in the same state (fixed by c8a9e5633). Each cost a launch and a PC e2e run for no change.

Change: scout prompts require an `already-done-check:` line per brief (the `git log -S<symbol>` and `git grep <symbol> tests/ ideas/done` run and its result), and a red-fix brief starts with `git log --oneline <last-green-sha>..main -- <spec>` ("touched since" commits). Where a commit already touched the spec, the coordinator verifies the spec on current main before launching a builder.

## Triage 2026-12-10 (ideas-triage-close-14)

Partly shipped: slug dedupe against ideas/done and merged slugs ([scout-dedupe-against-done-and-merged](../done/scout-dedupe-against-done-and-merged.md), [scout-prefilters-exit10](../done/scout-prefilters-exit10.md), [scout-pool-check-each-slug](../done/scout-pool-check-each-slug.md)). Truly left: no `already-done-check:` line is required in the scout format (no match in tools/ or .claude/rules), and red-fix briefs do not yet start with the touched-since log of the spec (nightly-status prints "touched since" for reds, but the brief rule does not require it).

## Update 2026-12-10 (scout-brief-already-done-check-slice)

The `already-done-check:` line is now flagged by `scout:check` (see [scout-brief-already-done-check-slice](../done/scout-brief-already-done-check-slice.md)), and so is the `touched-since:` line on red-fix briefs (see [scout-red-fix-touched-since-flag](../done/scout-red-fix-touched-since-flag.md)). Left: naming both lines in `.claude/rules/coordinator-loop.md` rule 8.3 (owner-edited file).

## Closed 2026-12-10 (idea housekeeping)

The checks ship in `scout:check`. The remaining wording edit in `.claude/rules/coordinator-loop.md` is owner-owned and not done here.
