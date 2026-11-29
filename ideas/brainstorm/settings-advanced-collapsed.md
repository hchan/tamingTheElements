---
status: idea
added: 2026-11-28
sim: no | size: S | blocked-by: none
---

# Settings: collapse the Advanced/tester group by default

Source: [menu-density-audit](../done/menu-density-audit.md) (Settings is about 2 screens; the Advanced tester options add several more).

## Goal

Collapse the Advanced/tester group by default with a native `<details>` (keyboard accessible, open state not persisted), keep Save and Back reachable, and drop the "Display" summary vs "Display Size" legend duplication only if purely redundant.

## Files

`src/ui/screens/settings.ts`, `src/ui/screens/settings.dom.test.ts`, `tests/e2e/settings-sections.spec.ts`, `tests/e2e/tester-mode.spec.ts`, `docs/TESTER-MODE.md`.

## Acceptance

dom project, eslint, typecheck, css-size, and `pnpm e2e -- settings-save settings-sections tester-mode` via the router.

## Findings (2026-11-28, checked on main c4cabb088)

- Already implemented: `section('Advanced', 'settingsAdvanced', ...)` in `settings.ts` builds a `<details>` that starts closed unless a notice is showing or tester mode is on (it opens only then). Audio, Controls and Display start open. `settings-sections`, `tester-mode`, `key-bindings-top` e2e specs and `settings.dom.test.ts` already reference `#settingsAdvanced`.
- The "Display" summary is not redundant: that section holds Display Size, game speed and the accessibility group, so the "Display Size" legend labels one of three groups. Left as is.
- Nothing to build for the collapse. Remaining optional check: whether Save/Back (`settingsBar`) stays visible without scrolling at 1280x720 with all sections open; that belongs to menu-density-audit's screenshots.
