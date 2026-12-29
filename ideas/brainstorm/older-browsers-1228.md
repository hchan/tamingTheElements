---
status: brainstorm
added: 2026-12-28
priority: medium
size: M
sim: no
class: bug
---

# A browser a few years old can tab through screens, start a tour, hear the fight and see the match hints

## Goal

On desktop browsers two to four years old (Safari 15.4 to 17, Firefox ESR 115, Chrome 100 to 115) find the screens and features that break for want of a newer method, CSS feature or sound format, and give each a small guard or fallback.

## Files

- `src/ui/tab-wrap.ts`
- `src/ui/tab-wrap-old-browser.dom.test.ts`
- `src/ui/screens/tour.ts`
- `src/ui/screens/arcade-versus.ts`
- `src/ui/screens/old-browser-start.dom.test.ts`
- `src/game/assets/load-list.ts`
- `src/game/scenes/Preload.ts`
- `src/game/scenes/preload-old-safari.dom.test.ts`
- `tools/assets/snd-m4a.sh`
- `.gitattributes`
- `public/assets/snd/damage.m4a`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/first-run-hint.ts`
- `src/game/app/old-browser-hints.dom.test.ts`
- `src/game/boot/presentation.ts`
- `src/game/boot/presentation-old-safari.dom.test.ts`
