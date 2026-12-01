---
status: idea
added: 2026-11-30
---

# DOM test for pad bindings section

## Problem

- The Settings pad (gamepad) bindings section lives in `src/ui/screens/pad-bindings-section.ts` and shows one row per action with a rebind control.
- Its DOM behaviour (rows rendered, rebind prompt, conflict handling, reset) needs a jsdom test so it is not only checked in a browser.
- Current state to verify first: `src/ui/screens/pad-bindings-section.dom.test.ts` already exists; read it, list which behaviours it does not cover and add only those, or close the idea if it is complete.

## Proposed fix

- Extend `pad-bindings-section.dom.test.ts` (project `dom`) with the missing cases, using the same fake pad and storage helpers as the key-bindings tests.
- Do not change `pad-bindings-section.ts` unless a case exposes a real bug; file that as its own idea.

## Test

- One row per bindable action with its current button label.
- Clicking a row enters the listening state; a fake pad button press sets the binding and leaves it.
- Binding a button already used swaps or warns, as `key-bindings.ts` does.
- Reset restores the defaults.
- Run with `corepack pnpm exec vitest run --project dom src/ui/screens/pad-bindings-section.dom.test.ts`.
