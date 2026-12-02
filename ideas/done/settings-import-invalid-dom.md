---
status: done
added: 2026-12-01
---

# Settings import of an invalid save: DOM test

## Problem

`src/ui/screens/settings-import.dom.test.ts` covers the confirmed and declined import paths only. Nothing pins the UI behaviour when the imported save fails validation (for example an unknown character in the garrison): the status line must show "The save file is invalid" and nothing may be persisted.

## Proposed fix

Add a dom test that imports an envelope whose garrison holds an unknown character name and asserts the message in `.settingsTransfer .settingsStatus`, that `importJson` was never called, and that the stored save's chapter is unchanged. Validation lives in `parseImport` (`src/game/platform/storage/export-import.ts`), reached through `runImport` from `settings-sections.ts`.

## Test

The new case in `settings-import.dom.test.ts`; it fails when `parseImport` skips validation and passes on main.
