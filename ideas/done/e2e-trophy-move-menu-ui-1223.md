---
status: done
priority: low
added: 2026-12-23
---

# Unit tests for menu and UI e2e assertions

## Problem

Seven menu and UI e2e specs (idle-aura-menu, key-bindings-top, menu-showcase, picker-bar, roster24-pick, settings-sections, online-lobby-demo) cost browser time for assertions that are data or CSS rules. Goal: full e2e under 30 min.

## Proposed fix

Move each assertion into a unit test or cite the existing one; layout-only checks stay page-level.

## Test

New: src/ui/screens/idle-aura-menu.dom.test.ts, menu-showcase-seed.dom.test.ts, settings-sticky-bar.dom.test.ts, src/game/app/roster24-pick-arena.test.ts; extended src/game/app/online-lobby-demo.dom.test.ts.

## Outcome

| spec:line | unit test or status |
|---|---|
| idle-aura-menu:26 data-element per element | src/ui/screens/idle-aura-menu.dom.test.ts "panel element" (fiara fire, echo air, rokcore earth, ishimi water) |
| idle-aura-menu:27-28 ::before content "" and pointer-events none | idle-aura-menu.dom.test.ts "both pseudo layers..." (CSS rule text) |
| idle-aura-menu:29-30 animation none under reduce / set otherwise | idle-aura-menu.dom.test.ts "animations exist only inside the no-preference media block" plus "Reduce motion switch zeroes animations" |
| idle-aura-menu:33 screenshot (SHOT_DIR only) | page-level, visual; no unit equivalent, no surviving journey spec |
| key-bindings-top:15-20 scroll reset on route change | src/ui/router-scroll.dom.test.ts:33-44 (scrollTo(0, 0) per route); in-viewport checks page-level, no unit equivalent |
| menu-showcase:25 image count per viewport | menu-showcase-seed.dom.test.ts "2 images on desktop and 3 on a wide screen"; slotsFor at src/ui/screens/menu-showcase.dom.test.ts:15-20 |
| menu-showcase:26-27 aria-hidden, pointer-events none | menu-showcase-seed.dom.test.ts "layer is aria-hidden and never takes the pointer"; aria-hidden also menu-showcase.dom.test.ts:48 |
| menu-showcase:28, 35 five entries, no forbidden words | src/ui/screens/menu-showcase.dom.test.ts:60-72 |
| menu-showcase:29-34 elementFromPoint hits the buttons | page-level (needs layout), no unit equivalent; the layer is pointer-events none (above) |
| menu-showcase:40-48 same seed same heroes | menu-showcase-seed.dom.test.ts "same ?seed=" ; pickShowcase determinism showcase-data.test.ts:34 |
| menu-showcase:51-67 reduced motion, nothing animates | menu-showcase-seed.dom.test.ts "animates only under no-preference and not with Reduce motion"; running-animation count is page-level |
| picker-bar:37-81 bar below scroll region, no sideways scroll, slots above bar, tile names >= 14 px, 4 viewports | page-level (layout), no unit equivalent, no surviving journey spec |
| picker-bar:88-105 partner slot / focused tile clear of the bar | page-level (layout); focus scroll-into-view at roster-view.ts:205 has no unit test |
| picker-bar:107-117 data-more toggles | src/ui/dom.dom.test.ts:68-80 (markMoreBelow) |
| picker-bar:119-153 More below pill placement | tests/repo/picker-more-below-placement.test.ts (pill ::before absolute, centred); size and clash checks page-level |
| picker-bar:155-159 select moves the detail pane (A8) | src/ui/screens/arcade-versus-form.dom.test.ts:205-208 |
| roster24-pick:14-25 picked hero boots as the player hero | src/game/app/roster24-pick-arena.test.ts (kindrel, nykra, quarrak, zephra: offered, defId, name, 200 ticks); browser arena boot page-level, covered by the other arena journey specs |
| settings-sections:11-12 page height < 2000 | page-level (layout) |
| settings-sections:15-17 Save and Back reachable | settings-sticky-bar.dom.test.ts (sticky top/bottom, scroll-padding 88px, one-viewport page); in-viewport check page-level |
| online-lobby-demo:16-23 rows, names, Join, Old, Host, Cancel hidden | online-lobby-demo.dom.test.ts (names, Join x4, one Old, Cancel hidden); mount at online-lobby-demo.dom.test.ts:7-14 |
| online-lobby-demo:34-37 public hides code, private shows "Game code: ABC 234" | online-lobby-demo.dom.test.ts "lobbyHost=public ..."; also online-lobby-view.dom.test.ts:268-286 |
| online-lobby-demo:38-48 code line left-aligned | page-level (layout) |
| online-lobby-demo:54-58 no flag, no canned rows | src/game/platform/flags.test.ts:66-70 (lobbyDemo parse) |
| screenshots (online-lobby-demo, key-bindings, settings) | page-level, visual |

fully deletable: online-lobby-demo.spec.ts (layout line 38-48 aside, which is cosmetic), roster24-pick.spec.ts. The other five keep layout or screenshot assertions with no unit equivalent (idle-aura-menu, key-bindings-top, menu-showcase, picker-bar, settings-sections).

Failing-first: each pinned rule broken in turn (pointer-events, data-element, showcase wide slots and inline pointer-events, sticky bar, lobbyHost private, arcadeSetup lead) failed 12 of the new tests; sources restored.
