---
status: idea
added: 2026-12-21
priority: high
---

# Announcer spoken-line history for e2e, so a11y-trap and a11y-features can use fastAnnounce (e2e-announcer-history-1221)

`?ff=fastAnnounce` could not be used by two slow specs: a11y-trap (the "armed" line replaces "placed" in the live region before the
poll sees it) and a11y-features (its `startBattle` helper has no URL to add the flag to). Expose the ordered list of spoken lines in
dev/test builds (`__TTE__.announcer.history()`), assert order on it in a11y-trap, and let `startBattle` take extra `ff` flags.
Measure on the PC before and after (two runs); keep a spec change only if it passes twice and is at least 10% faster on both.

## Outcome

Open.
