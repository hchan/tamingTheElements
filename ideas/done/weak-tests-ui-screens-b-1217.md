---
status: done
added: 2026-12-17
priority: low
---

# Weak tests: src/ui/screens part b (not in part a or round 5)

Pins measured (stable on repeat runs). Each mutation was a one-line production change, reverted with git checkout.

| Test | Pin | Mutation | Result |
|---|---|---|---|
| roster-hero-info.test.ts | heroLife(sindarosa, 2) = 294 | roster-hero-info.ts `difficulty: 1` to 3 | fails |
| roster-view.test.ts | heroLife(first hero, 1) = 717; 2 filled stack rows | same mutation | fails |
| roster-view-gapui6.test.ts | heroLife(first hero, 1) = 717 | same mutation | fails |
| portal-fx.test.ts | 1 ember after first frame; 12 static; 4 listeners | `seedStaticGlow` loop 12 to 11 | fails |
| settings-save.dom.test.ts | canvas fraction closeTo 0.75 | display-scale.ts fraction minus 0.1 | fails |
| settings-sections.dom.test.ts | 2 volume sliders | `VOLUME_BUSES.slice(1)` in audioControls | fails |
| showcase-data.test.ts | 113 / 114 right-facing picks over seeds 0-199 | right-facing flip rule changed in pickShowcase | fails (may be the existing flip assertion, not only the pins) |
| tour-pick.dom.test.ts | 3 hero abilities | hero-panel.ts `abilities.slice(1)` | fails |
| screens-a11y-names.dom.test.ts | help 12, pick 10, garrison 3 role=button and 2 button | help.ts back-to-top button not appended | fails |

Left weak on purpose (content-batch or roster counts, or values the test sets itself):
- race.dom.test.ts: `withSnag.length` (roster-driven).
- results.dom.test.ts: opponent quote `lines.length` (quote batch).
- settings-tester.dom.test.ts: full garrison length (roster size, 14 today).
- signature-traps.test.ts: enabled heroes length (flag/roster driven).
- screens-a11y-names.dom.test.ts: `unnamed()` helper count (differs per screen; each screen pins its own count where it is asserted).
- wiki.dom.test.ts, win-quotes.test.ts, win-quotes-locale.test.ts: content batches.

Files still weak (alphabetical): race.dom.test.ts, results.dom.test.ts, screens-a11y-names.dom.test.ts, settings-tester.dom.test.ts, signature-traps.test.ts, wiki.dom.test.ts, win-quotes-locale.test.ts, win-quotes.test.ts.
