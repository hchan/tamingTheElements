---
status: done
added: 2026-12-28
priority: medium
size: M
sim: no
class: bug
---

# A browser a few years old can tab through screens, start a Versus fight by key or pad, hear the fight and see the match hints

## Goal

On desktop browsers two to four years old (Safari 15.4 to 17, Firefox ESR 115, Chrome 100 to 115) find the screens and features that break for want of a newer method, CSS feature or sound format, and give each a small guard or fallback.

## Outcome

Browser version numbers here are from memory, not checked. No old browser was run; each test takes the missing method or feature away.

- Safari before 17.4 (no `checkVisibility`): Tab and the gamepad stopped on controls hidden by CSS and could stick there. The styles are now read instead. Test: `src/ui/tab-wrap-old-browser.dom.test.ts`.
- Safari before 16 (no `form.requestSubmit`): in Versus the pick key and pad Start did not start the fight. The button is clicked instead. Test: `src/ui/screens/old-browser-start.dom.test.ts`.
- Safari before 18.4 (no Ogg Vorbis): the fight sounds were silent. Each has an AAC twin, offered second. Tests: `src/game/scenes/preload-old-safari.dom.test.ts`, `tests/repo/sound-aac-twins.test.ts`.
- Safari before 16 and Chrome before 105 (no container units): the two-player key list and the first-fight card were placed below the arena and clipped. Both get a percent position. Test: `src/game/app/old-browser-hints.dom.test.ts`.
- Safari before 16.4 (prefixed fullscreen): leaving a fight stayed in fullscreen. Test: `src/game/boot/presentation.dom.test.ts`.
- Fine as they are: no regex lookbehind or `v` flag, no class static blocks in the built bundle, no newer array, set or promise methods; `requestIdleCallback`, `ResizeObserver` and `crypto.randomUUID` are guarded.
- Not changed, held elsewhere: `src/ui/screens/tour.ts` has the same `requestSubmit` call (use `start.click()`); `:has()` selector lists in the stylesheets (Firefox before 121); range-syntax container queries in the built CSS (Safari 16.0 to 16.3); `cqh` in `src/game/app/join-in-screen.ts`.
- Unproven: playback and hint placement on a real old browser; no screenshots.

## Files

- `.gitattributes`
- `docs/REPO-MAP.md`
- `public/assets/snd/adrenaline.m4a`
- `public/assets/snd/board_room_applause.m4a`
- `public/assets/snd/candy_dish_lid.m4a`
- `public/assets/snd/capture.m4a`
- `public/assets/snd/chaosBolt.m4a`
- `public/assets/snd/chaosOrb.m4a`
- `public/assets/snd/circusOfSlime.m4a`
- `public/assets/snd/cirmsonFire.m4a`
- `public/assets/snd/crimsonFire.m4a`
- `public/assets/snd/damage.m4a`
- `public/assets/snd/death.m4a`
- `public/assets/snd/door_knock_3x.m4a`
- `public/assets/snd/entanglingVines.m4a`
- `public/assets/snd/evilLaugh.m4a`
- `public/assets/snd/fade.m4a`
- `public/assets/snd/fadeIn.m4a`
- `public/assets/snd/fadeOut.m4a`
- `public/assets/snd/fireBreath.m4a`
- `public/assets/snd/fireCone.m4a`
- `public/assets/snd/fireDance.m4a`
- `public/assets/snd/fireHeal.m4a`
- `public/assets/snd/flame.m4a`
- `public/assets/snd/freezing.m4a`
- `public/assets/snd/hurricane.m4a`
- `public/assets/snd/iceBlast.m4a`
- `public/assets/snd/iceShard.m4a`
- `public/assets/snd/iceShock.m4a`
- `public/assets/snd/laser1.m4a`
- `public/assets/snd/laser2.m4a`
- `public/assets/snd/rockArmour.m4a`
- `public/assets/snd/rockBullet.m4a`
- `public/assets/snd/rockPellet.m4a`
- `public/assets/snd/slimeBlast.m4a`
- `public/assets/snd/sonarBlast.m4a`
- `public/assets/snd/stealHealth.m4a`
- `public/assets/snd/stick.m4a`
- `public/assets/snd/stranglingBranches.m4a`
- `public/assets/snd/swap.m4a`
- `public/assets/snd/victory.m4a`
- `public/assets/snd/whoosh.m4a`
- `src/game/app/arcade-keys-hint.ts`
- `src/game/app/first-run-hint.ts`
- `src/game/app/old-browser-hints.dom.test.ts`
- `src/game/assets/load-list.ts`
- `src/game/boot/presentation.ts`
- `src/game/boot/presentation.dom.test.ts`
- `src/game/scenes/Preload.ts`
- `src/game/scenes/preload-old-safari.dom.test.ts`
- `src/ui/screens/arcade-versus.ts`
- `src/ui/screens/old-browser-start.dom.test.ts`
- `src/ui/tab-wrap.ts`
- `src/ui/tab-wrap-old-browser.dom.test.ts`
- `tests/repo/sound-aac-twins.test.ts`
- `tools/assets/snd-m4a.sh`
- `ideas/done/older-browsers-1228.md`
