---
status: idea
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---
# Other keyboard layouts and input methods can join a fight, keep its keys and save a name

## Goal

Find and fix faults a player with a non-US keyboard or an input method would notice: fights, menus, text fields, shortcuts
and key rebinding.

- Firefox opened Quick Find on a fight key that types `'` or `/` (French AZERTY 4, Swiss and Spanish Minus).
- A friend could not join with J on a Russian, Greek or Hebrew keyboard.
- A display name in Hindi, Thai or Tamil was refused as not being letters.
- Key Bindings took `Unidentified` and the keyboard's page keys (Back would leave the fight).
- A bound numpad key with Num Lock off also scrolled the page.

## Files

- `src/game/input/keyboard-agent.ts`
- `src/game/input/keyboard-other-layouts.dom.test.ts`
- `src/game/app/join-in-screen.ts`
- `src/game/app/join-in-screen-layouts.dom.test.ts`
- `src/game/app/display-name.ts`
- `src/game/app/display-name-scripts.dom.test.ts`
- `src/game/platform/input/bindings.ts`
- `src/ui/screens/key-bindings.ts`
- `src/ui/screens/key-bindings-unknown-keys.dom.test.ts`
- `ideas/done/other-keyboards-and-input-methods-1228.md`

## Outcome

All five fixed. Tests, each seen failing without its fix: `src/game/input/keyboard-other-layouts.dom.test.ts`,
`src/game/app/join-in-screen-layouts.dom.test.ts`, `src/game/app/display-name-scripts.dom.test.ts` and
`src/ui/screens/key-bindings-unknown-keys.dom.test.ts`. No browser run: Quick Find itself and real input methods are unproven.

Read and found fine: fights, the Board and pause shortcuts go by physical key, so dead keys, Caps Lock, input methods and
AZERTY digits work; key-up releases by physical key; Escape in text fields is left to the field; a key with no code is refused.

Left as they are: `IntlRo`, `IntlYen` and media keys show their code names; a room name is capped at 16 UTF-8 bytes (about
5 Japanese or Thai characters).
