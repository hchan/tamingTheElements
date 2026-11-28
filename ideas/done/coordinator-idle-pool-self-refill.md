---
status: done
added: 2026-11-28
---

# The idle builder pool should refill itself

Between about 04:00 and 09:00 on 2026-11-28 the pool sat at 0 builders for ten ticks because the clean brainstorm queue was used up, and each tick only reported it. A tick that finds 0 launchable ideas should do the refill work itself, not note it.

- On an empty pool, the tick files follow-up ideas from the last merged builders' reports (screenshots owed, reruns owed, art re-bakes) and from unrecorded nightly reds, then launches.
- `pool:check` should say how many launchable ideas are left, so the tick can see the queue running dry before it is empty.
- Follow-ups owed from finished builders (b91 super-band spec, b74 stage-hazards earth spec, b79 mired drips re-shoot, b56 re-run) become idea files when the builder finishes, not at the end of the night.
- Smaller candidates: settings bar pinned vs tab order (sticky bottom plus scroll-padding-bottom), round-ready flash, a small-text card at 500 px height or less, a hazard-glyph helper, Trap/Cleanse icon art, `idea:claim` in builder briefs.

What shipped: `pnpm pool:check --ideas` prints "launchable ideas left: N" and a "RUNNING DRY: file follow-ups" line under 5 (tools/ci/pool-check-next.ts, tests/repo/pool-next.test.ts); tick-side refilling and builder follow-up filing remain process rules.
