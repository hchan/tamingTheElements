---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# A part of the game that failed to load late once is asked for again

## Outcome

- One dropped request no longer loses these for the visit: the fight's late layers, the arcade sounds, the sampled sounds (chunk and single files), the Training hitbox overlay and the gamepad section of Key Bindings. They ask once more; a fight layer that fails twice says the usual missing-part notice.
- A stylesheet that did not load is asked for again: `ensureCss` forgets its own link, and `retryLoad` re-requests the ones the build added, waiting at most 3 s for them. A menu showcase without its stylesheet removes itself.
- Tests (they failed before the fix): `src/game/app/late-parts-second-try.dom.test.ts`, `src/game/platform/retry-load.test.ts`, `src/game/audio/sample-sfx.test.ts`, `src/ui/dom.dom.test.ts`.
- Checked and left alone: lazy screens, fight-start imports and Guide (already retried); tour preload and splash art (already forget a failed promise); help board (says so and the next visit asks); idle prefetch, World Tour extras, result stills and effect chunks (silent decoration, next use asks); download and board-fight index (already loaded by then); arena pan (dev hook only); Phaser picture loads (Phaser retries them).
- Unproven: no browser run. Firefox and Safari may remember a failed `import()`, where only a reload helps. The build's stylesheet behaviour comes from reading the Vite source, not from watching it. The showcase and World Tour looks without their stylesheets come from reading the code.

## Goal

A brief network failure while a part of the game loads late must not leave a dead control, a blank screen or a part missing without a word.

## Files

- `tests/repo/every-picture-and-sound-exists.test.ts`
- `src/ui/dom.ts`
- `src/ui/screens/menu-showcase.ts`
- `src/ui/screens/key-bindings.ts`
- `src/game/platform/retry-load.ts`
- `src/game/scenes/arena-lazy-views.ts`
- `src/game/app/battle-sound.ts`
- `src/game/app/training.ts`
- `src/game/audio/sfx.ts`
- `src/game/audio/sample-sfx.ts`
- `src/game/app/late-parts-second-try.dom.test.ts`
- `src/game/platform/retry-load.test.ts`
- `src/game/audio/sample-sfx.test.ts`
- `src/ui/dom.dom.test.ts`
- `ideas/done/late-parts-second-try-1228.md`

## Progress

- Filed after reading every late load in `src/ui` and `src/game` (not online, not net).
