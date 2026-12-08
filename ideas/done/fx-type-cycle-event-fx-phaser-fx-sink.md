---
status: done
added: 2026-11-28
---

# Remove the type-only import cycle event-fx <-> phaser-fx-sink

Exposed when depcruise switched to the swc parser; `no-circular` currently ignores type-only edges. `phaser-fx-sink.ts` imported the `FxSink` type from `event-fx.ts`, which re-exports from `phaser-fx-sink.ts`.

## Goal

Move the shared type (`FxSink`) into a small third module `src/game/fx/fx-sink.ts`; `event-fx.ts` and `phaser-fx-sink.ts` import from it; `event-fx.ts` re-exports `FxSink` so existing importers are unchanged. Behaviour identical, view-only, no src/core.

## Files

- `src/game/fx/fx-sink.ts` (new), `src/game/fx/event-fx.ts`, `src/game/fx/phaser-fx-sink.ts`

## Acceptance

`corepack pnpm depcruise`, typecheck, eslint on touched files, `vitest run src/game/fx` green; every file under 500 lines.

Done: 9df94faa6
